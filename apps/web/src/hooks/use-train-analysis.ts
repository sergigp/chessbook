import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { TrainLine } from '@chessbook/domain/train/train-line';
import type { TrainWork } from '@chessbook/domain/train/train-work';
import {
  engineSupported,
  stockfishEngine,
  type AnalysisRequest,
  type EngineEvaluation,
  type StockfishEngine,
} from '../adapters/stockfish-engine';
import type { BrowserEvaluation } from '../api/positions';
import { toScore } from '../lib/to-score';
import { extendLine, LINE_DEPTH, lineSearchEpd, SCREEN_DEPTH, type LineDraft } from '../lib/train-line';
import { useRecordEvaluation } from '../queries/positions';
import { trainKeys, useRecordTrainLine, useTrainOverview } from '../queries/train';

/** How long the analysis pauses after a result could not be stored. */
const RETRY_MS = 30_000;

interface Searcher {
  /** resolves once a search reaches its depth, searching again when it was interrupted */
  search(request: Pick<AnalysisRequest, 'epd' | 'depth' | 'multiPv'>): Promise<EngineEvaluation>;
  /** stops the running search; its promise never settles */
  cancel(): void;
  cancelled(): boolean;
}

/** Works through the train overview's `work` with background searches while mounted (in the app shell). */
export function useTrainAnalysis(): void {
  const client = useQueryClient();
  const work = useTrainOverview({ enabled: engineSupported() }).data?.work;
  const recordEvaluation = useRecordEvaluation().mutateAsync;
  const recordLine = useRecordTrainLine().mutateAsync;
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!work || work.length === 0) return;
    const engine = stockfishEngine();
    if (!engine) return;
    const searcher = backgroundSearcher(engine);
    let retry: ReturnType<typeof setTimeout> | undefined;
    const reload = () => client.invalidateQueries({ queryKey: trainKeys.overview() });
    const analyse = async (item: TrainWork) => {
      if (item.kind === 'position') await recordEvaluation(await evaluate(searcher, item.epd));
      else await recordLine(await solve(searcher, { ...item, moves: [], scores: [] }));
    };
    void work
      .reduce(async (done, item) => {
        await done;
        if (!searcher.cancelled()) await analyse(item);
      }, Promise.resolve())
      .then(() => (searcher.cancelled() ? undefined : reload()))
      .catch(() => {
        if (searcher.cancelled()) return;
        retry = setTimeout(() => {
          setAttempt((count) => count + 1);
          void reload();
        }, RETRY_MS);
      });
    return () => {
      searcher.cancel();
      clearTimeout(retry);
    };
  }, [work, attempt, client, recordEvaluation, recordLine]);
}

function backgroundSearcher(engine: StockfishEngine): Searcher {
  let stop: (() => void) | undefined;
  let cancelled = false;
  const once = (request: Pick<AnalysisRequest, 'epd' | 'depth' | 'multiPv'>) =>
    new Promise<EngineEvaluation>((resolve) => {
      stop = engine.analyse({
        ...request,
        background: true,
        onUpdate: (evaluation) => {
          if (evaluation.done) resolve(evaluation);
        },
      });
    });
  const search: Searcher['search'] = async (request) => {
    const evaluation = await once(request);
    return evaluation.depth >= request.depth ? evaluation : search(request);
  };
  return {
    search,
    cancel: () => {
      cancelled = true;
      stop?.();
    },
    cancelled: () => cancelled,
  };
}

async function evaluate(searcher: Searcher, epd: string): Promise<BrowserEvaluation> {
  const evaluation = await searcher.search({ epd, depth: SCREEN_DEPTH });
  const score = toScore(evaluation) ?? { cp: 0 };
  return { epd, depth: evaluation.depth, score, bestUci: evaluation.bestUci, source: 'train' };
}

async function solve(searcher: Searcher, draft: LineDraft): Promise<TrainLine> {
  const evaluation = await searcher.search({ epd: lineSearchEpd(draft), depth: LINE_DEPTH, multiPv: 2 });
  const next = extendLine(draft, evaluation.lines ?? []);
  if (!next.done) return solve(searcher, next.draft);
  const { epd, moves, scores } = next.draft;
  return TrainLine.parse({ epd, moves, scores });
}
