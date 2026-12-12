import { Result } from 'better-result';
import type { Epd } from '@chessbook/domain/chess/epd';
import { toEpd, toStandardUci } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import { IllegalMove, IllegalPosition } from '../explorer/errors';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';
import type { EvaluationRepository } from '../../infrastructure/repositories/sqlite-evaluation-repository';
import { replacesEvaluation } from '../explorer/evaluation-precedence';

export type RecordedSource = Extract<Evaluation['source'], 'browser' | 'train'>;

export interface EvaluationRecorder {
  /**
   * Stores an evaluation computed in the browser unless the cached one takes precedence (`replacesEvaluation`). Answers the evaluation now
   * cached for the (normalised) position. A best move must be legal in the position and is stored in standard UCI.
   */
  record(
    epd: Epd,
    evaluation: Omit<Evaluation, 'source'>,
    source: RecordedSource,
  ): Promise<Result<Evaluation, IllegalPosition | IllegalMove>>;
}

export function createEvaluationRecorder(evaluations: EvaluationRepository): EvaluationRecorder {
  return {
    record: (epd, evaluation, source) =>
      Result.gen(async function* () {
        const position = yield* normalise(epd);
        const bestUci = evaluation.bestUci === undefined ? undefined : yield* standardUci(position, evaluation.bestUci);
        const current = await evaluations.find(position);
        const incoming: Evaluation = { ...evaluation, ...(bestUci && { bestUci }), source };
        if (current && !replacesEvaluation(incoming, current)) return Result.ok(current);
        await evaluations.save(position, incoming);
        return Result.ok(incoming);
      }),
  };
}

function normalise(epd: Epd): Result<Epd, IllegalPosition> {
  const position = toEpd(epd);
  return position ? Result.ok(position) : Result.err(new IllegalPosition({ epd, message: 'Illegal position' }));
}

function standardUci(epd: Epd, uci: string): Result<Uci, IllegalMove> {
  const standard = toStandardUci(epd, uci);
  return standard ? Result.ok(standard) : Result.err(new IllegalMove({ epd, uci, message: 'Illegal move' }));
}
