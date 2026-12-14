import type { Side } from '@chessbook/domain/chess/side';
import type { EngineScore } from '../lib/engine-score';
import { parseBestMove, parseInfoLine } from '../lib/uci-info';

/** One principal variation of a search, score from White's point of view. */
export interface EngineLine extends EngineScore {
  readonly pv: readonly string[];
}

/** Live engine output, score from White's point of view. */
export interface EngineEvaluation extends EngineScore {
  readonly depth: number;
  /** first move of the principal variation (standard UCI) */
  readonly bestUci?: string;
  readonly pv?: string[];
  /** every line of a multi-PV search, best first */
  readonly lines?: readonly EngineLine[];
  /** true once the search reached the requested depth */
  readonly done: boolean;
}

export interface AnalysisRequest {
  readonly epd: string;
  readonly depth: number;
  /** default 1 */
  readonly multiPv?: number;
  /** a background search never interrupts another search and is interrupted by any non-background one */
  readonly background?: boolean;
  readonly onUpdate: (evaluation: EngineEvaluation) => void;
}

/** One Stockfish worker shared by the whole app; only one search runs at a time. */
export interface StockfishEngine {
  /**
   * Starts analysing. A foreground request stops any running search, whose request then gets a final `done` update
   * with its last evaluation; a `background` one waits until the engine is free. Returns a cancel function.
   */
  analyse(request: AnalysisRequest): () => void;
}

export const ENGINE_NAME = 'Stockfish 19 Lite';
export const STOCKFISH_URL = '/stockfish/stockfish-19-lite-single.js';

let shared: { readonly workerType: typeof Worker; readonly engine: StockfishEngine } | undefined;

/** Lazily creates the shared engine. Undefined where Web Workers / WebAssembly are unavailable (tests, SSR). */
export function stockfishEngine(): StockfishEngine | undefined {
  if (!engineSupported()) return undefined;
  if (shared?.workerType !== Worker) {
    shared = { workerType: Worker, engine: createStockfishEngine(new Worker(STOCKFISH_URL)) };
  }
  return shared.engine;
}

/** Whether the browser can run the engine, without creating it. */
export function engineSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined';
}

/** Wraps a UCI worker. Exposed for tests with a fake worker-like object. */
export function createStockfishEngine(worker: Pick<Worker, 'postMessage' | 'onmessage'>): StockfishEngine {
  let current: AnalysisRequest | undefined;
  /** foreground request waiting for the running search to stop */
  let pending: AnalysisRequest | undefined;
  /** background request waiting for the engine to be free */
  let waiting: AnalysisRequest | undefined;
  let stopping = false;
  let last: EngineEvaluation | undefined;
  let lines: readonly EngineLine[] = [];
  let multiPv = 1;

  const send = (command: string) => worker.postMessage(command);
  const start = (request: AnalysisRequest) => {
    current = request;
    last = undefined;
    lines = [];
    if ((request.multiPv ?? 1) !== multiPv) {
      multiPv = request.multiPv ?? 1;
      send(`setoption name MultiPV value ${multiPv}`);
    }
    send(`position fen ${request.epd} 0 1`);
    send(`go depth ${request.depth}`);
  };
  const stopCurrent = () => {
    if (!current) return;
    current = undefined;
    stopping = true;
    send('stop');
  };
  const startNext = () => {
    const next = pending ?? waiting;
    if (current || !next) return;
    if (next === pending) pending = undefined;
    else waiting = undefined;
    start(next);
  };
  const finish = (bestMove: string | undefined) => {
    const finished = current;
    current = undefined;
    finished?.onUpdate({ ...(last ?? { depth: 0 }), bestUci: bestMove ?? last?.bestUci, done: true });
  };

  worker.onmessage = (event: MessageEvent) => {
    const line = String(event.data);
    if (line.startsWith('bestmove')) {
      if (stopping) stopping = false;
      else finish(parseBestMove(line));
      startNext();
      return;
    }
    if (!current || stopping) return;
    const info = parseInfoLine(line, sideOf(current.epd));
    if (!info) return;
    if (multiPv > 1) {
      lines = Object.assign([...lines], { [info.multipv - 1]: { cp: info.cp, mate: info.mate, pv: info.pv } });
    }
    if (info.multipv === 1) {
      last = { cp: info.cp, mate: info.mate, depth: info.depth, pv: info.pv, bestUci: info.pv[0], done: false };
    }
    if (!last) return;
    if (multiPv > 1) last = { ...last, lines };
    current.onUpdate(last);
  };
  send('uci');
  send('isready');

  const runForeground = (request: AnalysisRequest) => {
    if (!current && !stopping) return start(request);
    // Another consumer takes over: end the pre-empted search with what it has, so it never waits forever.
    current?.onUpdate({ ...(last ?? { depth: 0 }), done: true });
    pending?.onUpdate({ depth: 0, done: true });
    stopCurrent();
    pending = request;
  };
  const runBackground = (request: AnalysisRequest) => {
    if (!current && !stopping) return start(request);
    waiting?.onUpdate({ depth: 0, done: true });
    waiting = request;
  };

  return {
    analyse: (request) => {
      if (request.background) runBackground(request);
      else runForeground(request);
      return () => {
        if (pending === request) pending = undefined;
        if (waiting === request) waiting = undefined;
        if (current === request) stopCurrent();
      };
    },
  };
}

function sideOf(epd: string): Side {
  return epd.split(' ')[1] === 'b' ? 'black' : 'white';
}
