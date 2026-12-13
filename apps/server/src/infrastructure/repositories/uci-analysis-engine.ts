import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import type { EngineAnalysis, EngineLine } from '../../domain/analysis/engine-analysis';

export type { EngineAnalysis, EngineLine, SideScore } from '../../domain/analysis/engine-analysis';

export interface AnalyseOptions {
  readonly depth: number;
  /** default 1 */
  readonly multiPv?: number | undefined;
  /**
   * A new game starts with this search: every process clears its hash (`ucinewgame`) before its next search, so the
   * game's results don't depend on what was searched before.
   */
  readonly newGame?: boolean | undefined;
}

export type EngineKind = 'native' | 'wasm';

/** Long-lived UCI engine processes shared by the server. */
export interface AnalysisEngine {
  readonly kind: EngineKind;
  /** Analyses a FEN; waits for a free process. Throws when the engine cannot start, exits or does not answer in time. */
  analyse(fen: string, options: AnalyseOptions): Promise<EngineAnalysis>;
  /** Kills every process. */
  close(): void;
}

export interface UciAnalysisEngineOptions {
  readonly command: string;
  readonly args?: readonly string[] | undefined;
  readonly kind: EngineKind;
  /** processes; default 1 */
  readonly workers?: number | undefined;
  /** `Threads` option; not sent when undefined (the WASM build is single-threaded) */
  readonly threads?: number | undefined;
  /** `Hash` option in MB; default 64 */
  readonly hashMb?: number | undefined;
  /** per analysis; default 60 s */
  readonly timeoutMs?: number | undefined;
}

const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_HASH_MB = 64;
/** The bundled single-threaded WASM build: small and fast enough for depth-16 sweeps. */
const WASM_BUILD = 'bin/stockfish-19-lite-single.js';

export interface EngineCommand {
  readonly command: string;
  readonly args: readonly string[];
  readonly kind: EngineKind;
}

/** A native binary when `stockfishPath` is set, else the `stockfish` package's WASM build run by this Node. */
export function engineCommand(stockfishPath: string | undefined): EngineCommand {
  if (stockfishPath) return { command: stockfishPath, args: [], kind: 'native' };
  const packageJson = createRequire(import.meta.url).resolve('stockfish/package.json');
  return { command: process.execPath, args: [join(dirname(packageJson), WASM_BUILD)], kind: 'wasm' };
}

/** A pool of UCI processes started on first use and restarted after a crash or a timeout. */
export function createUciAnalysisEngine(options: UciAnalysisEngineOptions): AnalysisEngine {
  const workers = Array.from({ length: Math.max(1, options.workers ?? 1) }, () => createWorker(options));
  const idle = [...workers];
  const waiting: Job[] = [];
  /** bumped by each new game; a process clears its hash when it last did so for an older one */
  let game = 0;

  const dispatch = () => {
    while (idle.length > 0 && waiting.length > 0) {
      const worker = idle.shift();
      const job = waiting.shift();
      if (!worker || !job) return;
      void worker
        .run(job.fen, job.options, job.game)
        .then(job.resolve, job.reject)
        .finally(() => {
          idle.push(worker);
          dispatch();
        });
    }
  };

  return {
    kind: options.kind,
    analyse: (fen, analyseOptions) =>
      new Promise((resolve, reject) => {
        if (analyseOptions.newGame) game += 1;
        waiting.push({ fen, options: analyseOptions, game, resolve, reject });
        dispatch();
      }),
    close: () => workers.forEach((worker) => worker.kill()),
  };
}

/** One `info … score … pv …` line; undefined for other lines (bounds, currmove, strings). */
export function parseInfo(
  line: string,
): (EngineLine & { readonly depth: number; readonly multiPv: number }) | undefined {
  if (!line.startsWith('info ') || / (lowerbound|upperbound) /.test(line)) return undefined;
  const score = / score (cp|mate) (-?\d+)/.exec(line);
  const depth = / depth (\d+)/.exec(line);
  const pv = / pv (.+)$/.exec(line);
  if (!score?.[2] || !depth?.[1] || !pv?.[1]) return undefined;
  const value = Number(score[2]);
  return {
    depth: Number(depth[1]),
    multiPv: Number(/ multipv (\d+)/.exec(line)?.[1] ?? 1),
    score: score[1] === 'cp' ? { cp: value } : { mate: value },
    pv: pv[1].trim().split(/\s+/),
  };
}

interface Job {
  readonly fen: string;
  readonly options: AnalyseOptions;
  /** the game the search belongs to */
  readonly game: number;
  readonly resolve: (analysis: EngineAnalysis) => void;
  readonly reject: (error: unknown) => void;
}

interface Worker {
  run(fen: string, options: AnalyseOptions, game: number): Promise<EngineAnalysis>;
  kill(): void;
}

interface Process {
  readonly child: ChildProcessWithoutNullStreams;
  /** called for each output line; replaced per command */
  onLine: (line: string) => void;
  onExit: () => void;
  multiPv: number;
  /** the game its hash was last cleared for */
  game: number;
}

function createWorker(options: UciAnalysisEngineOptions): Worker {
  let current: Process | undefined;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const kill = () => {
    current?.child.kill();
    current = undefined;
  };

  /** Sends `command` and resolves once a line satisfies `done`; rejects on exit or timeout. */
  const exchange = (
    process: Process,
    command: string,
    done: (line: string) => boolean,
    onLine?: (line: string) => void,
  ) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        kill();
        reject(new Error(`engine did not answer within ${timeoutMs} ms`));
      }, timeoutMs);
      process.onExit = () => {
        clearTimeout(timer);
        reject(new Error('engine exited'));
      };
      process.onLine = (line) => {
        onLine?.(line);
        if (done(line)) {
          clearTimeout(timer);
          resolve();
        }
      };
      process.child.stdin.write(`${command}\n`);
    });

  const start = async (): Promise<Process> => {
    if (current) return current;
    const child = spawn(options.command, options.args ?? [], { stdio: ['pipe', 'pipe', 'pipe'] });
    const process: Process = { child, onLine: () => undefined, onExit: () => undefined, multiPv: 1, game: 0 };
    current = process;
    child.stdin.on('error', () => undefined);
    child.stderr.resume();
    const exited = () => {
      if (current === process) current = undefined;
      process.onExit();
    };
    child.on('error', exited);
    child.on('exit', exited);
    createInterface({ input: child.stdout }).on('line', (line) => process.onLine(line));
    await exchange(process, 'uci', (line) => line === 'uciok');
    const settings = [
      ...(options.threads === undefined ? [] : [`setoption name Threads value ${options.threads}`]),
      `setoption name Hash value ${options.hashMb ?? DEFAULT_HASH_MB}`,
    ];
    await exchange(process, [...settings, 'isready'].join('\n'), (line) => line === 'readyok');
    return process;
  };

  return {
    kill,
    run: async (fen, { depth, multiPv = 1 }, game) => {
      try {
        const process = await start();
        if (process.game !== game) {
          await exchange(process, 'ucinewgame\nisready', (line) => line === 'readyok');
          process.game = game;
        }
        if (process.multiPv !== multiPv) {
          await exchange(process, `setoption name MultiPV value ${multiPv}\nisready`, (line) => line === 'readyok');
          process.multiPv = multiPv;
        }
        const lines = new Map<number, EngineLine & { readonly depth: number }>();
        await exchange(
          process,
          `position fen ${fen}\ngo depth ${depth}`,
          (line) => line.startsWith('bestmove'),
          (line) => {
            const info = parseInfo(line);
            if (info) lines.set(info.multiPv, info);
          },
        );
        const ordered = [...lines.entries()].sort(([a], [b]) => a - b).map(([, line]) => line);
        return {
          depth: Math.max(0, ...ordered.map((line) => line.depth)),
          lines: ordered.map(({ score, pv }) => ({ score, pv })),
        };
      } catch (error) {
        kill();
        throw error;
      }
    },
  };
}
