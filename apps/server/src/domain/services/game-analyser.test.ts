import { describe, expect, it } from 'vitest';
import { toEpd } from '@chessbook/domain/chess/position';
import { DEFAULT_SETTINGS } from '@chessbook/domain/settings/settings';
import { gameAccuracy } from '../analysis/accuracy';
import { ANALYSIS_VERSION } from '../analysis/analysis-version';
import { winPercent } from '../analysis/win-percent';
import { pliesOf } from '../games/game-plies';
import { GameId } from '../games/game-id';
import type { AnalysisEngine } from '../../infrastructure/repositories/uci-analysis-engine';
import { createSqliteGameAnalysisRepository } from '../../infrastructure/repositories/sqlite-game-analysis-repository';
import { createSqliteGameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import { createSqliteSettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import { fixedClock } from '../../infrastructure/shared/clock';
import type { Database } from '../../infrastructure/shared/database';
import { testDatabase } from '../../infrastructure/shared/test-database';
import { fakeAnalysisEngine } from '../../infrastructure/testing/fake-analysis-engine';
import { failureOf } from '../../infrastructure/testing/failure-of';
import { aGame } from '../../infrastructure/testing/game-builder';
import { createSqliteEvaluationRepository } from '../../infrastructure/repositories/sqlite-evaluation-repository';
import { createGameAnalyser } from './game-analyser';

const NOW = '2026-12-01T12:00:00.000Z';
const GAME = GameId.parse('lichess:game0001');
/** I am Black and 3…Nf6?? allows 4.Qxf7#. */
const SCHOLARS_MATE =
  '[TimeControl "600+0"]\n\n1. e4 {[%clk 0:09:58]} 1... e5 {[%clk 0:09:57]} 2. Qh5 {[%clk 0:09:50]} 2... Nc6 {[%clk 0:09:40]} 3. Bc4 {[%clk 0:09:45]} 3... Nf6 {[%clk 0:09:38]} 4. Qxf7# 1-0';
const BEFORE_NF6 = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
const AFTER_NF6 = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
/** I am Black; the positions after each move follow. */
const ITALIAN = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 *';
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const AFTER_E5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
const AFTER_NF3 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2';
const AFTER_NC6 = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
const AFTER_BC4 = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3';
const AFTER_BC5 = 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
const RUY_LOPEZ =
  '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 *';
/** Sam Loyd's ten-move stalemate: Black to move has none. */
const STALEMATE =
  '1. e3 a5 2. Qh5 Ra6 3. Qxa5 h5 4. h4 Rah6 5. Qxc7 f6 6. Qxd7+ Kf7 7. Qxb7 Qd3 8. Qxb8 Qh7 9. Qxc8 Kg6 10. Qe6 1/2-1/2';
const STALEMATED = '5bnr/4p1pq/4Qpkr/7p/7P/4P3/PPPP1PP1/RNB1KBNR b KQ - 2 10';

const EQUAL = { score: { cp: 0 }, winWhite: 50, pv: [] };
const NO_ERRORS = { blunders: 0, mistakes: 0, inaccuracies: 0 };
/** 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6 4.Qxf7# with my (Black's) moves timed and, unless flagged, best. */
const SCHOLARS_MATE_MOVES = [
  { san: 'e4', uci: 'e2e4' },
  { san: 'e5', uci: 'e7e5', classification: 'best', accuracy: 100, clock: 597, spent: 3 },
  { san: 'Qh5', uci: 'd1h5' },
  { san: 'Nc6', uci: 'b8c6', classification: 'best', accuracy: 100, clock: 580, spent: 17 },
  { san: 'Bc4', uci: 'f1c4' },
  { san: 'Nf6', uci: 'g8f6', classification: 'best', accuracy: 100, clock: 578, spent: 2 },
  { san: 'Qxf7#', uci: 'h5f7' },
];
const MATED = { score: { mate: 0 }, winWhite: 100 };

describe('game analyser', () => {
  it('should classify my blunder, explain it and leave the final mate to the rules', async () => {
    const db = await testDatabase();
    await seedMyGame(db, SCHOLARS_MATE);
    const engine = fakeAnalysisEngine();
    engine.setLines(BEFORE_NF6, [
      { score: { cp: 0 }, pv: ['g7g6', 'h5f3'] },
      { score: { cp: -30 }, pv: ['d8e7'] },
      { score: { cp: -500 }, pv: ['a7a6'] },
    ]);
    engine.setLines(AFTER_NF6, [{ score: { mate: 1 }, pv: ['h5f7'] }]);
    const analyser = analyserOver(db, engine);

    const result = (await analyser.analyse(GAME)).unwrap().result;

    expect(result).toEqual({
      depth: 16,
      engine: 'wasm',
      accuracy: { white: 100, black: 18.7 },
      counts: { white: NO_ERRORS, black: { blunders: 1, mistakes: 0, inaccuracies: 0 } },
      positions: [
        EQUAL,
        EQUAL,
        EQUAL,
        EQUAL,
        EQUAL,
        { score: { cp: 0 }, winWhite: 50, bestUci: 'g7g6', pv: ['g7g6', 'h5f3'] },
        { score: { mate: 1 }, winWhite: 100, bestUci: 'h5f7', pv: ['h5f7'] },
        MATED,
      ],
      moves: SCHOLARS_MATE_MOVES.with(5, {
        san: 'Nf6',
        uci: 'g8f6',
        classification: 'blunder',
        accuracy: 8.5,
        clock: 578,
        spent: 2,
      }),
      flagged: [
        {
          ply: 5,
          side: 'black',
          san: 'Nf6',
          uci: 'g8f6',
          classification: 'blunder',
          winBefore: 50,
          winAfter: 0,
          bestSan: 'g6',
          bestUci: 'g7g6',
          facts: {
            bestLine: ['g6', 'Qf3'],
            alternatives: [{ san: 'Qe7', winPercent: 47.2 }],
            refutation: ['Qxf7#'],
            reason: 'Allows mate in 1',
          },
        },
      ],
    });
    expect(engine.requests).toEqual([
      { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', multiPv: 1, newGame: true },
      { fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', multiPv: 1 },
      { fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1', multiPv: 1 },
      { fen: 'rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 0 1', multiPv: 1 },
      { fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 0 1', multiPv: 1 },
      { fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 1', multiPv: 1 },
      { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1', multiPv: 1 },
      // the flagged move's position again, for its alternatives; never the final mate
      { fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 1', multiPv: 3 },
    ]);
  });

  it('should rate both sides and count their errors', async () => {
    const db = await testDatabase();
    await seedMyGame(db, SCHOLARS_MATE);
    const engine = fakeAnalysisEngine();
    engine.setLines(AFTER_NF6, [{ score: { mate: 1 }, pv: ['h5f7'] }]);
    const analyser = analyserOver(db, engine);

    const result = (await analyser.analyse(GAME)).unwrap().result;

    expect({ accuracy: result?.accuracy, counts: result?.counts }).toEqual({
      accuracy: { white: 100, black: 18.7 },
      counts: { white: NO_ERRORS, black: { blunders: 1, mistakes: 0, inaccuracies: 0 } },
    });
  });

  it('should classify and time only my moves', async () => {
    const db = await testDatabase();
    await seedMyGame(db, SCHOLARS_MATE);
    const analyser = analyserOver(db, fakeAnalysisEngine());

    const moves = (await analyser.analyse(GAME)).unwrap().result?.moves;

    expect(moves).toEqual(SCHOLARS_MATE_MOVES);
  });

  it('should store the finished analysis', async () => {
    const db = await testDatabase();
    await seedMyGame(db, SCHOLARS_MATE);
    const analyser = analyserOver(db, fakeAnalysisEngine());

    await analyser.analyse(GAME);

    expect(await createSqliteGameAnalysisRepository(db).find(GAME)).toEqual({
      gameId: GAME,
      version: ANALYSIS_VERSION,
      status: 'done',
      updatedAt: NOW,
      result: {
        depth: 16,
        engine: 'wasm',
        accuracy: { white: 100, black: 100 },
        counts: { white: NO_ERRORS, black: NO_ERRORS },
        positions: [EQUAL, EQUAL, EQUAL, EQUAL, EQUAL, EQUAL, EQUAL, MATED],
        moves: SCHOLARS_MATE_MOVES,
        flagged: [],
      },
    });
  });

  it('should store a failure when the engine fails', async () => {
    const db = await testDatabase();
    await seedMyGame(db, SCHOLARS_MATE);
    const engine = fakeAnalysisEngine();
    engine.failOn(BEFORE_NF6);
    const analyser = analyserOver(db, engine);

    const result = await analyser.analyse(GAME);

    expect(failureOf(result)).toEqual({ _tag: 'EngineFailure', message: 'engine exited' });
    expect(await createSqliteGameAnalysisRepository(db).find(GAME)).toEqual({
      gameId: GAME,
      version: ANALYSIS_VERSION,
      status: 'failed',
      updatedAt: NOW,
      error: 'engine exited',
    });
  });

  it('should fail to analyse an unknown game', async () => {
    const db = await testDatabase();
    await seedMyGame(db, SCHOLARS_MATE);
    const analyser = analyserOver(db, fakeAnalysisEngine());

    const result = await analyser.analyse(GameId.parse('lichess:missing'));

    expect(failureOf(result)).toEqual({
      _tag: 'GameNotFound',
      gameId: 'lichess:missing',
      message: 'Game lichess:missing not found',
    });
  });

  it('should search every position at the configured depth', async () => {
    const db = await testDatabase();
    await seedMyGame(db, ITALIAN);
    const depths: number[] = [];
    const fake = fakeAnalysisEngine();
    const engine: AnalysisEngine = {
      ...fake,
      analyse: (fen, options) => (depths.push(options.depth), fake.analyse(fen, options)),
    };
    const analyser = analyserOver(db, engine);

    await analyser.analyse(GAME);

    expect(depths).toEqual([16, 16, 16, 16, 16, 16, 16]);
  });

  it('should mark the game as being analysed while the engine works', async () => {
    const db = await testDatabase();
    await seedMyGame(db, ITALIAN);
    const analyses = createSqliteGameAnalysisRepository(db);
    const seen: (string | undefined)[] = [];
    const fake = fakeAnalysisEngine();
    const engine: AnalysisEngine = {
      ...fake,
      analyse: async (fen, options) => {
        seen.push((await analyses.find(GAME))?.status);
        return fake.analyse(fen, options);
      },
    };
    const analyser = analyserOver(db, engine);

    await analyser.analyse(GAME);

    expect(seen).toEqual(Array.from({ length: 7 }, () => 'analysing'));
  });

  it('should score a final stalemate as a draw without the engine', async () => {
    const db = await testDatabase();
    await seedMyGame(db, STALEMATE, { result: '1/2-1/2' });
    const engine = fakeAnalysisEngine();
    const analyser = analyserOver(db, engine);

    const result = (await analyser.analyse(GAME)).unwrap().result;

    expect(result?.positions).toEqual([...Array.from({ length: 19 }, () => EQUAL), { score: { cp: 0 }, winWhite: 50 }]);
    expect(engine.requests.map((request) => request.fen)).not.toContain(STALEMATED);
  });

  it('should store a failure when the engine has no line for a position', async () => {
    const db = await testDatabase();
    await seedMyGame(db, SCHOLARS_MATE);
    const engine = fakeAnalysisEngine();
    engine.setLines(BEFORE_NF6, []);
    const analyser = analyserOver(db, engine);

    const result = await analyser.analyse(GAME);

    const error = 'no engine line for r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq -';
    expect(failureOf(result)).toEqual({ _tag: 'EngineFailure', message: error });
    expect(await createSqliteGameAnalysisRepository(db).find(GAME)).toEqual({
      gameId: GAME,
      version: ANALYSIS_VERSION,
      status: 'failed',
      updatedAt: NOW,
      error,
    });
  });

  it('should store a failure when the search explaining a flagged move fails', async () => {
    const db = await testDatabase();
    await seedMyGame(db, SCHOLARS_MATE);
    const fake = fakeAnalysisEngine();
    fake.setLines(AFTER_NF6, [{ score: { mate: 1 }, pv: ['h5f7'] }]);
    const engine: AnalysisEngine = {
      ...fake,
      analyse: async (fen, options) => {
        if (options.multiPv === 3) throw new Error('engine exited');
        return fake.analyse(fen, options);
      },
    };
    const analyser = analyserOver(db, engine);

    const result = await analyser.analyse(GAME);

    expect(failureOf(result)).toEqual({ _tag: 'EngineFailure', message: 'engine exited' });
    expect(await createSqliteGameAnalysisRepository(db).find(GAME)).toEqual({
      gameId: GAME,
      version: ANALYSIS_VERSION,
      status: 'failed',
      updatedAt: NOW,
      error: 'engine exited',
    });
  });

  it('should rate a side with several mistakes well below the mean of its moves', async () => {
    const db = await testDatabase();
    await seedMyGame(db, RUY_LOPEZ);
    const engine = fakeAnalysisEngine();
    // White's edge jumps with my 3rd, 6th and 9th moves and every other move keeps it
    pliesOf(RUY_LOPEZ).forEach((ply, index) => {
      const played = index + 1;
      const edge = played >= 18 ? 700 : played >= 12 ? 350 : played >= 6 ? 150 : 0;
      engine.setLines(ply.epdAfter, [{ score: { cp: played % 2 === 0 ? edge : -edge }, pv: [] }]);
    });
    const analyser = analyserOver(db, engine);

    const result = (await analyser.analyse(GAME)).unwrap().result!;

    const whiteWins = result.positions.map((position) => winPercent(position.score));
    expect(result.accuracy).toEqual(gameAccuracy(whiteWins, 'white'));
    const mine = result.moves.flatMap((move) => move.accuracy ?? []);
    const mean = mine.reduce((sum, accuracy) => sum + accuracy, 0) / mine.length;
    expect(mean - result.accuracy.black).toBeGreaterThanOrEqual(10);
  });

  it('should rate a clean game 100 for both sides', async () => {
    const db = await testDatabase();
    await seedMyGame(db, RUY_LOPEZ);
    const analyser = analyserOver(db, fakeAnalysisEngine());

    const result = (await analyser.analyse(GAME)).unwrap().result;

    expect(result?.accuracy).toEqual({ white: 100, black: 100 });
  });

  it('should analyse a game without moves', async () => {
    const db = await testDatabase();
    await seedMyGame(db, '*');
    const analyser = analyserOver(db, fakeAnalysisEngine());

    const result = (await analyser.analyse(GAME)).unwrap().result;

    expect(result).toEqual({
      depth: 16,
      engine: 'wasm',
      accuracy: { white: 100, black: 100 },
      counts: { white: NO_ERRORS, black: NO_ERRORS },
      positions: [],
      moves: [],
      flagged: [],
    });
  });

  it("should count the opponent's errors without explaining them", async () => {
    const db = await testDatabase();
    await seedMyGame(db, '1. e4 e5 2. Nf3 Nc6 3. Bc4 *');
    const engine = fakeAnalysisEngine();
    engine.setLines(AFTER_BC4, [{ score: { cp: 500 }, pv: [] }]);
    const analyser = analyserOver(db, engine);

    const result = (await analyser.analyse(GAME)).unwrap().result;

    expect(result).toEqual({
      depth: 16,
      engine: 'wasm',
      accuracy: { white: 32.1, black: 100 },
      counts: { white: { blunders: 1, mistakes: 0, inaccuracies: 0 }, black: NO_ERRORS },
      positions: [EQUAL, EQUAL, EQUAL, EQUAL, EQUAL, { score: { cp: -500 }, winWhite: 13.7, pv: [] }],
      moves: [
        { san: 'e4', uci: 'e2e4' },
        { san: 'e5', uci: 'e7e5', classification: 'best', accuracy: 100 },
        { san: 'Nf3', uci: 'g1f3' },
        { san: 'Nc6', uci: 'b8c6', classification: 'best', accuracy: 100 },
        { san: 'Bc4', uci: 'f1c4' },
      ],
      flagged: [],
    });
  });

  it("should judge each side's moves by that side's rating", async () => {
    const db = await testDatabase();
    // a 4 % drop is an inaccuracy for me at 2500 but fine for a 1000 opponent; a 7 % drop a mistake for me
    await seedMyGame(db, ITALIAN, { whiteRating: 1000, blackRating: 2500 });
    const engine = fakeAnalysisEngine();
    engine.setLines(AFTER_NF3, [{ score: { cp: 44 }, pv: [] }]);
    engine.setLines(AFTER_BC5, [{ score: { cp: 80 }, pv: [] }]);
    const analyser = analyserOver(db, engine);

    const result = (await analyser.analyse(GAME)).unwrap().result;

    const unexplained = { bestLine: [], alternatives: [], refutation: [] };
    expect(result).toEqual({
      depth: 16,
      engine: 'wasm',
      accuracy: { white: 91.3, black: 80.8 },
      counts: { white: NO_ERRORS, black: { blunders: 0, mistakes: 1, inaccuracies: 1 } },
      positions: [
        EQUAL,
        EQUAL,
        EQUAL,
        { score: { cp: -44 }, winWhite: 46, pv: [] },
        EQUAL,
        EQUAL,
        { score: { cp: 80 }, winWhite: 57.3, pv: [] },
      ],
      moves: [
        { san: 'e4', uci: 'e2e4' },
        { san: 'e5', uci: 'e7e5', classification: 'best', accuracy: 100 },
        { san: 'Nf3', uci: 'g1f3' },
        { san: 'Nc6', uci: 'b8c6', classification: 'inaccuracy', accuracy: 83.4 },
        { san: 'Bc4', uci: 'f1c4' },
        { san: 'Bc5', uci: 'f8c5', classification: 'mistake', accuracy: 71.9 },
      ],
      flagged: [
        {
          ply: 3,
          side: 'black',
          san: 'Nc6',
          uci: 'b8c6',
          classification: 'inaccuracy',
          winBefore: 54,
          winAfter: 50,
          bestSan: 'Nc6',
          bestUci: 'b8c6',
          facts: unexplained,
        },
        {
          ply: 5,
          side: 'black',
          san: 'Bc5',
          uci: 'f8c5',
          classification: 'mistake',
          winBefore: 50,
          winAfter: 42.7,
          bestSan: 'Bc5',
          bestUci: 'f8c5',
          facts: unexplained,
        },
      ],
    });
  });

  it("should call my move best when it is the engine's and good when another was", async () => {
    const db = await testDatabase();
    await seedMyGame(db, ITALIAN);
    const engine = fakeAnalysisEngine();
    engine.setLines(AFTER_E4, [{ score: { cp: 0 }, pv: ['e7e5'] }]);
    engine.setLines(AFTER_E5, [{ score: { cp: 40 }, pv: [] }]);
    engine.setLines(AFTER_NF3, [{ score: { cp: 0 }, pv: ['g8f6'] }]);
    engine.setLines(AFTER_NC6, [{ score: { cp: 40 }, pv: [] }]);
    const analyser = analyserOver(db, engine);

    const moves = (await analyser.analyse(GAME)).unwrap().result?.moves;

    expect(moves).toEqual([
      { san: 'e4', uci: 'e2e4' },
      { san: 'e5', uci: 'e7e5', classification: 'best', accuracy: 84.7 },
      { san: 'Nf3', uci: 'g1f3' },
      { san: 'Nc6', uci: 'b8c6', classification: 'good', accuracy: 84.7 },
      { san: 'Bc4', uci: 'f1c4' },
      { san: 'Bc5', uci: 'f8c5', classification: 'best', accuracy: 100 },
    ]);
  });

  it("should score each position from White's view with its best move in standard UCI and 12 plies of pv", async () => {
    const db = await testDatabase();
    await seedMyGame(db, ITALIAN);
    const engine = fakeAnalysisEngine();
    const castlingLine = [
      'e1h1',
      'g8f6',
      'd2d3',
      'd7d6',
      'c2c3',
      'e8h8',
      'b1d2',
      'a7a6',
      'a2a4',
      'h7h6',
      'h2h3',
      'c8e6',
      'c4e6',
      'f7e6',
    ];
    engine.setLines(AFTER_E5, [{ score: { cp: 100 }, pv: ['g1f3', 'b8c6'] }]);
    engine.setLines(AFTER_NF3, [{ score: { cp: 100 }, pv: ['b8c6'] }]);
    engine.setLines(AFTER_BC5, [{ score: { cp: 0 }, pv: castlingLine }]);
    const analyser = analyserOver(db, engine);

    const positions = (await analyser.analyse(GAME)).unwrap().result?.positions;

    expect(positions).toEqual([
      EQUAL,
      EQUAL,
      { score: { cp: 100 }, winWhite: 59.1, bestUci: 'g1f3', pv: ['g1f3', 'b8c6'] },
      { score: { cp: -100 }, winWhite: 40.9, bestUci: 'b8c6', pv: ['b8c6'] },
      EQUAL,
      EQUAL,
      { score: { cp: 0 }, winWhite: 50, bestUci: 'e1g1', pv: castlingLine.slice(0, 12) },
    ]);
  });

  it('should keep the positions it searched as local evaluations for the builder', async () => {
    const db = await testDatabase();
    await seedMyGame(db, ITALIAN);
    const evaluations = createSqliteEvaluationRepository(db, fixedClock(NOW));
    const engine = fakeAnalysisEngine();
    engine.setLines(AFTER_E4, [{ score: { cp: -30 }, pv: ['e7e5'] }]);
    const analyser = analyserOver(db, engine);

    await analyser.analyse(GAME);

    expect(await evaluations.find(toEpd(AFTER_E4)!)).toEqual({
      cp: 30,
      depth: 16,
      bestUci: 'e7e5',
      source: 'local',
    });
  });

  it('should not replace a deeper stored evaluation', async () => {
    const db = await testDatabase();
    await seedMyGame(db, ITALIAN);
    const evaluations = createSqliteEvaluationRepository(db, fixedClock(NOW));
    const deeper = { cp: 25, depth: 40, source: 'cloud' as const };
    await evaluations.save(toEpd(AFTER_E4)!, deeper);
    const analyser = analyserOver(db, fakeAnalysisEngine());

    await analyser.analyse(GAME);

    expect(await evaluations.find(toEpd(AFTER_E4)!)).toEqual(deeper);
  });

  it('should store a failure when the analysis crashes', async () => {
    const db = await testDatabase();
    await seedMyGame(db, ITALIAN);
    const engine: AnalysisEngine = {
      ...fakeAnalysisEngine(),
      analyse: async () => {
        throw new Error('engine pipe closed');
      },
    };
    const analyser = analyserOver(db, engine);

    await analyser.analyse(GAME);

    expect(await createSqliteGameAnalysisRepository(db).find(GAME)).toEqual({
      gameId: GAME,
      version: ANALYSIS_VERSION,
      status: 'failed',
      updatedAt: NOW,
      error: 'engine pipe closed',
    });
  });
});

/** Stores `pgn` as a game I played with Black against a lower rated opponent, with default settings. */
async function seedMyGame(db: Database, pgn: string, overrides: Parameters<typeof aGame>[0] = {}) {
  await createSqliteGameRepository(db).insert([
    aGame({
      pgn,
      mySide: 'black',
      white: 'rival',
      black: 'me',
      whiteRating: 1500,
      blackRating: 1700,
      result: '1-0',
      ...overrides,
    }),
  ]);
  await createSqliteSettingsRepository(db).save(DEFAULT_SETTINGS);
}

/** The analyser over `engine`; its repositories are the real ones of `db`. */
function analyserOver(db: Database, engine: AnalysisEngine) {
  return createGameAnalyser({
    games: createSqliteGameRepository(db),
    analyses: createSqliteGameAnalysisRepository(db),
    evaluations: createSqliteEvaluationRepository(db, fixedClock(NOW)),
    engine,
    settings: createSqliteSettingsRepository(db),
    clock: fixedClock(NOW),
    depth: 16,
  });
}
