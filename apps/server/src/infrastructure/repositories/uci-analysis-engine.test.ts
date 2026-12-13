import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createUciAnalysisEngine, engineCommand, parseInfo, type AnalysisEngine } from './uci-analysis-engine';

const SCRIPTED = resolve(import.meta.dirname, '__fixtures__/scripted-uci-engine.mjs');
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const pools: AnalysisEngine[] = [];
/** Middlegame positions of an Accelerated Dragon, where the hash left by other searches changes the scores. */
const SICILIAN = [
  'r1bq1rk1/pp2ppbp/2np1np1/8/2PNP3/2N1B3/PP2BPPP/R2QK2R w KQ - 2 9',
  'r2q1rk1/pp1bppbp/2np1np1/8/2PNP3/2N1B3/PP1QBPPP/R3K2R w KQ - 4 10',
  'r1bqk2r/pp2bppp/2nppn2/8/3NP3/2N1B3/PPP1BPPP/R2QK2R w KQkq - 0 8',
];

afterEach(() => {
  pools.splice(0).forEach((engine) => engine.close());
});

describe('uci engine pool', () => {
  it('should answer the best line with its score from the side to move', async () => {
    const result = await pool([]).analyse(AFTER_E4, { depth: 16 });

    expect(result).toEqual({ depth: 16, lines: [{ score: { cp: -35 }, pv: ['e7e5', 'g1f3'] }] });
  });

  it('should answer every line of a multi-pv search, best first', async () => {
    const result = await pool([]).analyse(AFTER_E4, { depth: 12, multiPv: 3 });

    expect(result.lines).toEqual([
      { score: { cp: -35 }, pv: ['e7e5', 'g1f3'] },
      { score: { cp: -80 }, pv: ['c7c5'] },
      { score: { cp: -120 }, pv: ['d7d6'] },
    ]);
  });

  it('should read mate scores', async () => {
    const result = await pool(['mate -3']).analyse(AFTER_E4, { depth: 8 });

    expect(result).toEqual({ depth: 8, lines: [{ score: { mate: -3 }, pv: ['e7e5', 'g1f3'] }] });
  });

  it('should keep one process across analyses and change its line count', async () => {
    const engine = pool([]);

    const first = await engine.analyse(AFTER_E4, { depth: 8, multiPv: 2 });
    const second = await engine.analyse(AFTER_E4, { depth: 8 });

    const best = { score: { cp: -35 }, pv: ['e7e5', 'g1f3'] };
    expect(first).toEqual({ depth: 8, lines: [best, { score: { cp: -80 }, pv: ['c7c5'] }] });
    expect(second).toEqual({ depth: 8, lines: [best] });
  });

  it('should run queued analyses on free processes', async () => {
    const engine = pool([], { workers: 2 });

    const results = await Promise.all([1, 2, 3].map(() => engine.analyse(AFTER_E4, { depth: 4 })));

    const answer = { depth: 4, lines: [{ score: { cp: -35 }, pv: ['e7e5', 'g1f3'] }] };
    expect(results).toEqual([answer, answer, answer]);
  });

  it('should fail an analysis the engine crashes on and restart for the next one', async () => {
    const marker = join(mkdtempSync(join(tmpdir(), 'engine-')), 'crashed');
    const engine = pool(['cp 20', marker]);

    const crashed = await engine.analyse(AFTER_E4, { depth: 8 }).then(
      () => false,
      () => true,
    );
    const next = await engine.analyse(AFTER_E4, { depth: 8 });

    expect(crashed).toBe(true);
    expect(next).toEqual({ depth: 8, lines: [{ score: { cp: 20 }, pv: ['e7e5', 'g1f3'] }] });
  });

  it('should give up when the engine does not answer in time', async () => {
    const result = pool(['hang'], { timeoutMs: 300 }).analyse(AFTER_E4, { depth: 8 });

    await expect(result).rejects.toThrow('did not answer');
  });

  it('should fail when the engine cannot start', async () => {
    const engine = createUciAnalysisEngine({ command: '/nonexistent/stockfish', kind: 'native' });
    pools.push(engine);

    await expect(engine.analyse(AFTER_E4, { depth: 8 })).rejects.toThrow();
  });

  it('should run analyses in parallel on as many processes as workers', async () => {
    const log = tempFile('log');
    const engine = loggingPool(log, { workers: 2 });

    const results = await Promise.all([1, 2].map(() => engine.analyse(AFTER_E4, { depth: 8 })));

    // each process scores its best line with its pid: two processes, two pids
    expect(results.map(bestCp).toSorted()).toEqual(pidsIn(log).toSorted());
  });

  it('should keep using the same process', async () => {
    const log = tempFile('log');
    const engine = loggingPool(log);

    const first = await engine.analyse(AFTER_E4, { depth: 8 });
    const second = await engine.analyse(AFTER_E4, { depth: 8 });

    const [pid] = pidsIn(log);
    expect(pidsIn(log)).toEqual([pid]);
    expect([bestCp(first), bestCp(second)]).toEqual([pid, pid]);
  });

  it('should set up the engine with the default hash and change its line count only when it differs', async () => {
    const log = tempFile('log');
    const engine = loggingPool(log);

    await engine.analyse(AFTER_E4, { depth: 8, multiPv: 2 });
    await engine.analyse(AFTER_E4, { depth: 9, multiPv: 2 });

    expect(commandsIn(log)).toEqual([
      'uci',
      'setoption name Hash value 64',
      'isready',
      'setoption name MultiPV value 2',
      'isready',
      `position fen ${AFTER_E4}`,
      'go depth 8',
      `position fen ${AFTER_E4}`,
      'go depth 9',
    ]);
  });

  it('should clear the hash of every process once when a new game starts', async () => {
    const log = tempFile('log');
    const engine = loggingPool(log, { workers: 2 });
    await Promise.all([engine.analyse(AFTER_E4, { depth: 8 }), engine.analyse(AFTER_E4, { depth: 8 })]);

    await engine.analyse(AFTER_E4, { depth: 8, newGame: true });
    await Promise.all([engine.analyse(AFTER_E4, { depth: 8 }), engine.analyse(AFTER_E4, { depth: 8 })]);
    await Promise.all([engine.analyse(AFTER_E4, { depth: 8 }), engine.analyse(AFTER_E4, { depth: 8 })]);

    expect(commandsIn(log).filter((command) => command === 'ucinewgame')).toEqual(['ucinewgame', 'ucinewgame']);
  });

  it('should clear the hash before the first search of a new game', async () => {
    const log = tempFile('log');
    const engine = loggingPool(log);
    await engine.analyse(AFTER_E4, { depth: 8 });

    await engine.analyse(AFTER_E4, { depth: 9, newGame: true });

    expect(commandsIn(log).slice(5)).toEqual(['ucinewgame', 'isready', `position fen ${AFTER_E4}`, 'go depth 9']);
  });

  it('should set the threads and hash it is given', async () => {
    const log = tempFile('log');

    await loggingPool(log, { threads: 2, hashMb: 32 }).analyse(AFTER_E4, { depth: 8 });

    expect(commandsIn(log)).toEqual([
      'uci',
      'setoption name Threads value 2',
      'setoption name Hash value 32',
      'isready',
      `position fen ${AFTER_E4}`,
      'go depth 8',
    ]);
  });

  it('should order the lines of a multi-pv search by their rank', async () => {
    const log = tempFile('log');

    const result = await loggingPool(log).analyse(AFTER_E4, { depth: 8, multiPv: 3 });

    const [pid] = pidsIn(log);
    expect(result).toEqual({
      depth: 8,
      lines: [
        { score: { cp: pid }, pv: ['e7e5'] },
        { score: { cp: -20 }, pv: ['e7e5'] },
        { score: { cp: -30 }, pv: ['e7e5'] },
      ],
    });
  });

  it('should restart an engine that died while idle', async () => {
    const log = tempFile('log');
    const engine = loggingPool(log, { timeoutMs: 2000 });
    const first = await engine.analyse(AFTER_E4, { depth: 8 });
    const [pid = 0] = pidsIn(log);
    process.kill(pid);
    await waitUntilDead(pid);

    const second = await engine.analyse(AFTER_E4, { depth: 8 });

    expect([bestCp(first), bestCp(second)]).toEqual(pidsIn(log));
  });

  it('should kill an engine that did not answer in time and start a new one', async () => {
    const log = tempFile('log');
    const engine = loggingPool(log, { hangOnce: tempFile('hung'), timeoutMs: 300 });

    const hung = await engine.analyse(AFTER_E4, { depth: 8 }).then(
      () => false,
      () => true,
    );
    const next = await engine.analyse(AFTER_E4, { depth: 8 });
    const [hungPid = 0, nextPid] = pidsIn(log);
    await waitUntilDead(hungPid);

    expect(hung).toBe(true);
    expect(bestCp(next)).toBe(nextPid);
    expect(isAlive(hungPid)).toBe(false);
  });

  it('should kill its processes on close', async () => {
    const log = tempFile('log');
    const engine = loggingPool(log);
    await engine.analyse(AFTER_E4, { depth: 8 });
    const [pid = 0] = pidsIn(log);

    engine.close();
    await waitUntilDead(pid);

    expect(isAlive(pid)).toBe(false);
  });
});

describe('bundled engine', () => {
  it('should find the mate in one with the wasm build', async () => {
    const engine = createUciAnalysisEngine(engineCommand(undefined));
    pools.push(engine);

    const result = await engine.analyse('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', { depth: 6 });

    expect(result).toEqual({ depth: 6, lines: [{ score: { mate: 1 }, pv: ['a1a8'] }] });
  });

  it('should give a new game the same results whatever was searched before', async () => {
    const fresh = createUciAnalysisEngine(engineCommand(undefined));
    const used = createUciAnalysisEngine(engineCommand(undefined));
    pools.push(fresh, used);
    for (const fen of SICILIAN.slice(1)) await used.analyse(fen, { depth: 14 });

    const game = async (engine: AnalysisEngine) => {
      const results = [];
      for (const [index, fen] of SICILIAN.entries()) {
        results.push(await engine.analyse(fen, { depth: 12, newGame: index === 0 }));
      }
      return results;
    };

    expect(await game(used)).toEqual(await game(fresh));
  });
});

describe('engine command', () => {
  it('should run a configured native binary', () => {
    expect(engineCommand('/usr/bin/stockfish')).toEqual({ command: '/usr/bin/stockfish', args: [], kind: 'native' });
  });

  it('should fall back to the bundled wasm build run by node', () => {
    const command = engineCommand(undefined);

    expect({ ...command, args: command.args.map((arg) => existsSync(arg)) }).toEqual({
      command: process.execPath,
      args: [true],
      kind: 'wasm',
    });
  });
});

describe('parseInfo', () => {
  it('should ignore bound scores and lines without a pv', () => {
    expect([
      parseInfo('info depth 10 multipv 1 score cp 30 lowerbound nodes 5 pv e2e4'),
      parseInfo('info depth 10 currmove e2e4 currmovenumber 1'),
      parseInfo('info string NNUE evaluation enabled'),
    ]).toEqual([undefined, undefined, undefined]);
  });

  it('should ignore lines without a depth, a score or a pv', () => {
    expect([
      parseInfo('info multipv 1 score cp 10 pv e2e4'),
      parseInfo('info depth 5 multipv 1 pv e2e4'),
      parseInfo('info depth 10 multipv 1 score cp 30 nodes 5'),
    ]).toEqual([undefined, undefined, undefined]);
  });

  it('should read the line rank and a pv with extra spaces', () => {
    expect(parseInfo('info depth 12 seldepth 14 multipv 12 score mate -2 nodes 9 pv e2e4  e7e5 ')).toEqual({
      depth: 12,
      multiPv: 12,
      score: { mate: -2 },
      pv: ['e2e4', 'e7e5'],
    });
  });

  it('should take a line without a rank as the best one', () => {
    expect(parseInfo('info depth 8 score cp 15 pv e2e4')).toEqual({
      depth: 8,
      multiPv: 1,
      score: { cp: 15 },
      pv: ['e2e4'],
    });
  });
});

function pool(args: readonly string[], options: { timeoutMs?: number; workers?: number } = {}): AnalysisEngine {
  const engine = createUciAnalysisEngine({
    command: process.execPath,
    args: [SCRIPTED, ...args],
    kind: 'wasm',
    ...options,
  });
  pools.push(engine);
  return engine;
}

/**
 * A UCI engine that appends every command it reads to `log` (after a `pid <n>` line when it starts) and scores the best
 * line of each search with its pid, so a test can tell processes apart. Prints the multi-pv lines worst first. With
 * `hangOnce` (a marker file) it ignores its first `go`.
 */
function loggingEngine(log: string, options: { hangOnce?: string } = {}): string {
  return `
const fs = require('node:fs');
const log = ${JSON.stringify(log)};
const hangOnce = ${JSON.stringify(options.hangOnce ?? null)};
fs.appendFileSync(log, 'pid ' + process.pid + '\\n');
let multiPv = 1;
require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {
  fs.appendFileSync(log, line + '\\n');
  if (line === 'uci') process.stdout.write('id name logging\\nuciok\\n');
  if (line === 'isready') process.stdout.write('readyok\\n');
  const option = /^setoption name MultiPV value (\\d+)/.exec(line);
  if (option) multiPv = Number(option[1]);
  if (!line.startsWith('go ')) return;
  if (hangOnce && !fs.existsSync(hangOnce)) return void fs.writeFileSync(hangOnce, 'hung');
  for (let k = multiPv; k >= 1; k -= 1) {
    const score = k === 1 ? process.pid : -10 * k;
    process.stdout.write('info depth 8 multipv ' + k + ' score cp ' + score + ' pv e7e5\\n');
  }
  process.stdout.write('bestmove e7e5\\n');
});`;
}

function loggingPool(
  log: string,
  options: { hangOnce?: string; workers?: number; threads?: number; hashMb?: number; timeoutMs?: number } = {},
): AnalysisEngine {
  const { hangOnce, ...poolOptions } = options;
  const engine = createUciAnalysisEngine({
    command: process.execPath,
    args: ['-e', loggingEngine(log, { hangOnce })],
    kind: 'native',
    ...poolOptions,
  });
  pools.push(engine);
  return engine;
}

const tempFile = (name: string) => join(mkdtempSync(join(tmpdir(), 'engine-')), name);
const commandsIn = (log: string) =>
  readFileSync(log, 'utf8')
    .split('\n')
    .filter((line) => line !== '' && !line.startsWith('pid '));
const pidsIn = (log: string) =>
  readFileSync(log, 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('pid '))
    .map((line) => Number(line.slice('pid '.length)));
const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
async function waitUntilDead(pid: number) {
  for (let attempt = 0; attempt < 100 && isAlive(pid); attempt += 1) await new Promise((r) => setTimeout(r, 20));
}
const bestCp = (result: Awaited<ReturnType<AnalysisEngine['analyse']>>) => {
  const score = result.lines[0]?.score;
  return score && 'cp' in score ? score.cp : undefined;
};
