import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import type { AnalysedMove } from '@chessbook/domain/games/analysed-move';
import { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import { GameAnalysisResponse } from '@chessbook/domain/games/game-analysis-response';
import { GameListItem } from '@chessbook/domain/games/game-list-item';
import { DEFAULT_SETTINGS } from '@chessbook/domain/settings/settings';
import { Username } from '@chessbook/domain/settings/username';
import { ANALYSIS_VERSION } from '../../domain/analysis/analysis-version';
import { FAILED_RETRY_MS } from '../../domain/analysis/needs-work';
import type { Game } from '../../domain/games/game';
import { GameId } from '../../domain/games/game-id';
import { CoachModelError, TIMEOUT_MESSAGE } from '../../infrastructure/repositories/claude-cli-coach-model';
import { createSqliteGameAnalysisRepository } from '../../infrastructure/repositories/sqlite-game-analysis-repository';
import { createSqliteGameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import { createSqliteSettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import type { Database } from '../../infrastructure/shared/database';
import { failingAnswer } from '../../infrastructure/testing/fake-coach-model';
import { aGame } from '../../infrastructure/testing/game-builder';
import { createTestApp, TEST_APP_NOW } from '../../infrastructure/testing/test-app';

const MY_SETTINGS = { ...DEFAULT_SETTINGS, lichessUsername: Username.parse('me') };
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -';
const BEFORE_NF3 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -';
const AFTER_NF3 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -';
const EQUAL = { score: { cp: 0 }, winWhite: 50, pv: [] };
const NO_ERRORS = { blunders: 0, mistakes: 0, inaccuracies: 0 };
/** The analysis of 1.e4 e5 2.Nf3 by the default fake engine (`{ cp: 0 }` everywhere). */
const QUIET_ANALYSIS = {
  depth: 16,
  engine: 'wasm',
  accuracy: { white: 100, black: 100 },
  counts: { white: NO_ERRORS, black: NO_ERRORS },
  positions: [EQUAL, EQUAL, EQUAL, EQUAL],
  moves: [
    { san: 'e4', uci: 'e2e4', classification: 'best', accuracy: 100 },
    { san: 'e5', uci: 'e7e5', classification: 'best' },
    { san: 'Nf3', uci: 'g1f3', classification: 'best', accuracy: 100 },
  ],
  flagged: [],
};
const MY_MOVES_AND_THEIRS = [
  { san: 'e4', uci: 'e2e4', classification: 'good', accuracy: 80 },
  { san: 'e5', uci: 'e7e5' },
  { san: 'Nf3', uci: 'g1f3', classification: 'best', accuracy: 100 },
  { san: 'Nc6', uci: 'b8c6' },
] as const;
const THINK_TIME_HEADER =
  "The user's think time on each of their moves (time spent, then clock left after the move); use it for questions about time or the clock:";
const SUMMARISED = { availability: 'available', status: 'done', summary: 'Coach answer 1', explanations: [] };

describe('game analysis endpoints', () => {
  it('should fail to read or request the analysis of an unknown game', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, []);

    const read = await app.request('/api/games/lichess:missing/analysis');
    const requested = await app.request('/api/games/lichess:missing/analysis', { method: 'POST' });

    expect(await responseOf(read)).toEqual({ status: 404, body: { error: 'Game lichess:missing not found' } });
    expect(await responseOf(requested)).toEqual({ status: 404, body: { error: 'Game lichess:missing not found' } });
  });

  it('should report a recent game as queued and an old one as not expected', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10), myGame('old', 90)]);

    const recent = await app.request('/api/games/lichess:recent/analysis');
    const old = await app.request('/api/games/lichess:old/analysis');

    expect(await responseOf(recent)).toEqual({ status: 200, body: { status: 'queued' } });
    expect(await responseOf(old)).toEqual({ status: 200, body: { status: 'none' } });
  });

  it('should analyse the backlog in the background and serve the result', async () => {
    const { app, db, worker } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);

    await worker.runUntilIdle();
    const response = await app.request('/api/games/lichess:recent/analysis');

    expect(await responseOf(response)).toEqual({
      status: 200,
      body: { status: 'done', result: QUIET_ANALYSIS, coach: SUMMARISED },
    });
  });

  it("should classify the opponent's moves when serving an analysis", async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10, { pgn: '1. e4 e5 2. Nf3 Nc6 1-0' })]);
    await storeAnalysis(db, 'recent', [50, 40, 70, 70, 70], MY_MOVES_AND_THEIRS);

    const response = await app.request('/api/games/lichess:recent/analysis');

    expect(GameAnalysisResponse.parse(await response.json()).result?.moves).toEqual([
      { san: 'e4', uci: 'e2e4', classification: 'good', accuracy: 80 },
      { san: 'e5', uci: 'e7e5', classification: 'blunder' },
      { san: 'Nf3', uci: 'g1f3', classification: 'best', accuracy: 100 },
      { san: 'Nc6', uci: 'b8c6', classification: 'best' },
    ]);
  });

  it("should classify White's moves when I played Black", async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10, { pgn: '1. e4 e5 2. Nf3 Nc6 0-1', mySide: 'black', result: '0-1' })]);
    const [e5, nc6] = [
      { san: 'e5', uci: 'e7e5', classification: 'best', accuracy: 100 },
      { san: 'Nc6', uci: 'b8c6', classification: 'good', accuracy: 90 },
    ] as const;
    const theirs = [
      { san: 'e4', uci: 'e2e4' },
      { san: 'Nf3', uci: 'g1f3' },
    ] as const;
    await storeAnalysis(db, 'recent', [50, 47, 47, 17, 17], [theirs[0], e5, theirs[1], nc6]);

    const response = await app.request('/api/games/lichess:recent/analysis');

    expect(GameAnalysisResponse.parse(await response.json()).result?.moves).toEqual([
      { ...theirs[0], classification: 'good' },
      e5,
      { ...theirs[1], classification: 'blunder' },
      nc6,
    ]);
  });

  it('should classify an opponent move that was the stored best move as best', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10, { pgn: '1. e4 e5 1-0' })]);
    await storeAnalysis(db, 'recent', [50, 40, 43], MY_MOVES_AND_THEIRS.slice(0, 2), 'e7e5');

    const response = await app.request('/api/games/lichess:recent/analysis');

    expect(GameAnalysisResponse.parse(await response.json()).result?.moves).toEqual([
      { san: 'e4', uci: 'e2e4', classification: 'good', accuracy: 80 },
      { san: 'e5', uci: 'e7e5', classification: 'best' },
    ]);
  });

  it('should classify the opponent by their own rating', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10, { pgn: '1. e4 e5 1-0', blackRating: 2500 })]);
    const mine = { san: 'e4', uci: 'e2e4', classification: 'inaccuracy', accuracy: 70 } as const;
    await storeAnalysis(db, 'recent', [50, 42, 50], [mine, MY_MOVES_AND_THEIRS[1]!]);

    const response = await app.request('/api/games/lichess:recent/analysis');

    expect(GameAnalysisResponse.parse(await response.json()).result?.moves).toEqual([
      mine,
      { san: 'e5', uci: 'e7e5', classification: 'mistake' },
    ]);
  });

  it('should analyse a requested old game first', async () => {
    const { app, db, worker, engine } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10), myGame('old', 90, { pgn: '1. d4 d5 2. c4 1-0' })]);

    const response = await app.request('/api/games/lichess:old/analysis', { method: 'POST' });
    await worker.runUntilIdle();
    const old = await app.request('/api/games/lichess:old/analysis');

    expect(await responseOf(response)).toEqual({ status: 202, body: { status: 'queued' } });
    // the old game's positions are analysed before the recent game's
    expect(engine.requests.map(({ fen }) => fen)).toEqual([
      `${START} 0 1`,
      'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1',
      'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 1',
      'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 1',
      `${START} 0 1`,
      `${AFTER_E4} 0 1`,
      `${BEFORE_NF3} 0 1`,
      `${AFTER_NF3} 0 1`,
    ]);
    expect(await responseOf(old)).toEqual({
      status: 200,
      body: {
        status: 'done',
        result: {
          ...QUIET_ANALYSIS,
          moves: [
            { san: 'd4', uci: 'd2d4', classification: 'best', accuracy: 100 },
            { san: 'd5', uci: 'd7d5', classification: 'best' },
            { san: 'c4', uci: 'c2c4', classification: 'best', accuracy: 100 },
          ],
        },
        coach: { ...SUMMARISED, summary: 'Coach answer 2' },
      },
    });
  });

  it('should list my accuracy and errors with each analysed game', async () => {
    const { app, db, worker } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10), myGame('old', 90)]);

    await worker.runUntilIdle();
    const response = await app.request('/api/games');

    expect(await responseOf(response)).toEqual({
      status: 200,
      body: [
        listItem('recent', 10, {
          analysis: { status: 'done', accuracy: 100, opponentAccuracy: 100, blunders: 0, mistakes: 0, inaccuracies: 0 },
        }),
        listItem('old', 90),
      ],
    });
  });

  it('should keep a failed analysis failed until it is retried', async () => {
    const { app, db, worker, engine } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    engine.failOn(START);

    await worker.runUntilIdle();
    const response = await app.request('/api/games/lichess:recent/analysis');

    expect(await responseOf(response)).toEqual({ status: 200, body: { status: 'failed' } });
  });

  it('should report the engine and the queue', async () => {
    const { app, db, worker } = await createTestApp();
    await seedMyGames(db, [myGame('a', 1), myGame('b', 2)]);

    const before = await app.request('/api/analysis/status');
    await worker.runUntilIdle();
    const after = await app.request('/api/analysis/status');

    expect(await responseOf(before)).toEqual({
      status: 200,
      body: { engine: 'wasm', queued: 2, coach: 'available' },
    });
    expect(await responseOf(after)).toEqual({ status: 200, body: { engine: 'wasm', queued: 0, coach: 'available' } });
  });
});

describe('game coach endpoints', () => {
  it('should write the summary after the analysis and serve it with the analysis', async () => {
    const { app, db, worker, engine } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    // 2.Nf3 is an inaccuracy (50 → 44.6), so the coach does not explain it by itself
    engine.setLines(BEFORE_NF3, [{ score: { cp: 0 }, pv: ['d2d4'] }]);
    engine.setLines(AFTER_NF3, [{ score: { cp: 60 }, pv: ['d7d5'] }]);
    await worker.runUntilIdle();

    const response = await app.request('/api/games/lichess:recent/analysis');

    expect(GameAnalysisResponse.parse(await response.json()).coach).toEqual(SUMMARISED);
  });

  it('should explain an inaccuracy on request', async () => {
    const { app, db, worker, engine } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    engine.setLines(BEFORE_NF3, [{ score: { cp: 0 }, pv: ['d2d4'] }]);
    engine.setLines(AFTER_NF3, [{ score: { cp: 60 }, pv: ['d7d5'] }]);
    await worker.runUntilIdle();

    const response = await app.request('/api/games/lichess:recent/coach', postJson({ ply: 2 }));
    await worker.runUntilIdle();
    const analysis = await app.request('/api/games/lichess:recent/analysis');

    expect(await responseOf(response)).toEqual({ status: 202, body: { status: 'pending' } });
    expect(GameAnalysisResponse.parse(await analysis.json()).coach).toEqual({
      ...SUMMARISED,
      explanations: [{ ply: 2, status: 'done', text: 'Coach answer 2' }],
    });
  });

  it('should fail to request the coach when the CLI is missing', async () => {
    const { app, db, coach } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    coach.setStatus('missing');

    const response = await app.request('/api/games/lichess:recent/coach', postJson({}));

    expect(await responseOf(response)).toEqual({
      status: 503,
      body: { error: 'Install and sign in to the Claude CLI to get AI coaching', coach: 'missing' },
    });
  });
});

describe('analysis of requested old games', () => {
  it('should write the coach summary of an old game once its requested analysis is done', async () => {
    const { app, db, worker } = await createTestApp();
    await seedMyGames(db, [myGame('old', 90)]);

    await app.request('/api/games/lichess:old/analysis', { method: 'POST' });
    await worker.runUntilIdle();
    const response = await app.request('/api/games/lichess:old/analysis');

    expect(GameAnalysisResponse.parse(await response.json()).coach).toEqual(SUMMARISED);
  });

  it('should retry a requested old game an hour after its analysis failed', async () => {
    const { app, db, worker, engine, clock } = await createTestApp();
    await seedMyGames(db, [myGame('old', 90)]);
    engine.failOn(START);
    await app.request('/api/games/lichess:old/analysis', { method: 'POST' });
    await worker.runUntilIdle();

    engine.recover(START);
    clock.advance(FAILED_RETRY_MS);
    await worker.runUntilIdle();
    const response = await app.request('/api/games/lichess:old/analysis');

    expect(await responseOf(response)).toEqual({
      status: 200,
      body: { status: 'done', result: QUIET_ANALYSIS, coach: SUMMARISED },
    });
  });

  it('should offer to analyse again an old game analysed by a previous analysis version', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('old', 90)]);
    await createSqliteGameAnalysisRepository(db).save({
      gameId: GameId.parse('lichess:old'),
      version: ANALYSIS_VERSION - 1,
      status: 'done',
      updatedAt: TEST_APP_NOW,
    });

    const response = await app.request('/api/games/lichess:old/analysis');

    expect(await responseOf(response)).toEqual({ status: 200, body: { status: 'none' } });
  });
});

describe('game chat endpoints', () => {
  it('should answer about the position at a ply and continue the conversation', async () => {
    const { app, db, coach } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);

    const first = await app.request('/api/games/lichess:recent/chat', ask('why is this a mistake?', 3));
    await app.request('/api/games/lichess:recent/chat', ask('what about Bd7?', 3));
    const messages = await app.request('/api/games/lichess:recent/chat');

    expect(await responseOf(first)).toEqual({ status: 200, body: { answer: 'Coach answer 1' } });
    expect(coach.prompts.map((prompt) => prompt.sessionId)).toEqual([undefined, 'session-1']);
    expect(await responseOf(messages)).toEqual({
      status: 200,
      body: [
        { role: 'user', ply: 3, text: 'why is this a mistake?', createdAt: TEST_APP_NOW },
        { role: 'coach', ply: 3, text: 'Coach answer 1', createdAt: TEST_APP_NOW },
        { role: 'user', ply: 3, text: 'what about Bd7?', createdAt: TEST_APP_NOW },
        { role: 'coach', ply: 3, text: 'Coach answer 2', createdAt: TEST_APP_NOW },
      ],
    });
  });

  it('should ground the question in the position and the move that led to it', async () => {
    const { app, db, coach } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);

    await app.request('/api/games/lichess:recent/chat', ask('why?', 3));

    expect(coach.prompts[0]?.prompt).toContain('The user reached this position by playing 2.Nf3');
    expect(coach.prompts[0]?.prompt).toContain('User question: why?');
  });

  it('should start a new conversation when the stored one can no longer be continued', async () => {
    const { app, db, coach } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    await app.request('/api/games/lichess:recent/chat', ask('why?', 3));
    coach.answerWith(failingAnswer('The coach failed: No conversation found with session ID: session-1'));

    const response = await app.request('/api/games/lichess:recent/chat', ask('and now?', 3));

    expect(await responseOf(response)).toEqual({ status: 200, body: { answer: 'Coach answer 3' } });
    expect(coach.prompts.map((prompt) => prompt.sessionId)).toEqual([undefined, 'session-1', undefined]);
  });

  it('should refuse an empty question', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);

    const response = await app.request('/api/games/lichess:recent/chat', ask('   ', 3));

    expect(await responseOf(response)).toEqual({ status: 400, body: { error: 'Invalid request: Ask a question' } });
  });

  it('should say when the coach took too long', async () => {
    const { app, db, coach } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    coach.answerWith(new CoachModelError('timeout', TIMEOUT_MESSAGE));

    const response = await app.request('/api/games/lichess:recent/chat', ask('why?', 3));

    expect(await responseOf(response)).toEqual({ status: 503, body: { error: 'The coach took too long to answer' } });
  });

  it('should fail to chat when the coach is off', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    await createSqliteSettingsRepository(db).save({ ...MY_SETTINGS, aiCoach: false });

    const response = await app.request('/api/games/lichess:recent/chat', ask('why?', 3));

    expect(await responseOf(response)).toEqual({
      status: 503,
      body: { error: 'The AI coach is turned off in Settings' },
    });
  });

  it('should fail to chat about an unknown game', async () => {
    const { app, db } = await createTestApp();
    await seedMyGames(db, []);

    const read = await app.request('/api/games/lichess:missing/chat');
    const asked = await app.request('/api/games/lichess:missing/chat', ask('why?', 1));

    expect(await responseOf(read)).toEqual({ status: 404, body: { error: 'Game lichess:missing not found' } });
    expect(await responseOf(asked)).toEqual({ status: 404, body: { error: 'Game lichess:missing not found' } });
  });

  it('should ground the question in engine searches of the position and of the move played', async () => {
    const { app, db, coach, engine } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    engine.setLines(AFTER_NF3, [
      { score: { cp: 10 }, pv: ['b8c6', 'f1b5'] },
      { score: { cp: 0 }, pv: ['d7d6'] },
    ]);
    engine.setLines(BEFORE_NF3, [{ score: { cp: 30 }, pv: ['d2d4', 'e5d4'] }]);

    await app.request('/api/games/lichess:recent/chat', ask('why?', 3));

    expect(groundingOf(coach.prompts[0]?.prompt)).toEqual([
      'Engine analysis of the CURRENT position:',
      '- Best move for the side to move: Nc6 (win 50.9%); principal line: Nc6 Bb5.',
      '- Other moves that are about as good (within 5 win%-points): d6 (win 50%). Treat these as equally valid; recommend whichever is simplest/most natural.',
      `The user reached this position by playing 2.Nf3 (from FEN ${BEFORE_NF3}).`,
      'Engine analysis of the move 2.Nf3:',
      '- Best move for the side to move: d4 (win 52.8%); principal line: d4 exd4.',
      '- The move Nf3 is classified as fine (win 52.8% → 49.1%, a drop of 3.7). The engine prefers d4 instead. Best reply after it: Nc6 Bb5.',
    ]);
    expect(engine.requests).toEqual([
      { fen: `${AFTER_NF3} 0 1`, multiPv: 3 },
      { fen: `${BEFORE_NF3} 0 1`, multiPv: 3 },
    ]);
  });

  it('should use the stored verdict on a flagged move only and the game speed once analysed', async () => {
    const { app, db, coach, engine, worker } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    engine.setLines(BEFORE_NF3, [{ score: { cp: 0 }, pv: ['d2d4'] }]);
    engine.setLines(AFTER_NF3, [{ score: { cp: 60 }, pv: ['d7d5'] }]);
    await worker.runUntilIdle();

    await app.request('/api/games/lichess:recent/chat', ask('why?', 2));
    await app.request('/api/games/lichess:recent/chat', ask('why?', 3));

    const [, atPly2, atPly3] = coach.prompts;
    // 1...e5 is not flagged and the engine has no line before it: no verdict on it
    expect(groundingOf(atPly2?.prompt).filter((line) => !line.startsWith('This is a'))).toEqual([
      'Engine analysis of the CURRENT position:',
      '- Best move for the side to move: d4 (win 50%); principal line: d4.',
      `The user reached this position by playing 1...e5 (from FEN ${AFTER_E4}).`,
    ]);
    expect(groundingOf(atPly3?.prompt)).toEqual([
      'This is a blitz game. Judge moves against blitz-appropriate standards: faster modes (bullet/blitz) excuse imperfect moves and reward practical, low-risk choices under time pressure, while slower modes (rapid/classical) warrant more precision.',
      'Engine analysis of the CURRENT position:',
      '- Best move for the side to move: d5 (win 55.5%); principal line: d5.',
      `The user reached this position by playing 2.Nf3 (from FEN ${BEFORE_NF3}).`,
      'Engine analysis of the move 2.Nf3:',
      '- Best move for the side to move: d4 (win 50%); principal line: d4.',
      '- The move Nf3 is classified an inaccuracy (win 50% → 44.5%, a drop of 5.5). The engine prefers d4 instead. Best reply after it: d5.',
    ]);
    expect(engine.requests).toEqual([
      // the analysis, from a cleared hash
      { fen: `${START} 0 1`, multiPv: 1, newGame: true },
      { fen: `${AFTER_E4} 0 1`, multiPv: 1 },
      { fen: `${BEFORE_NF3} 0 1`, multiPv: 1 },
      { fen: `${AFTER_NF3} 0 1`, multiPv: 1 },
      { fen: `${BEFORE_NF3} 0 1`, multiPv: 3 },
      // the chat
      { fen: `${BEFORE_NF3} 0 1`, multiPv: 3 },
      { fen: `${AFTER_E4} 0 1`, multiPv: 3 },
      { fen: `${AFTER_NF3} 0 1`, multiPv: 3 },
    ]);
  });

  it('should judge the move played without the position after it when the engine fails there', async () => {
    const { app, db, coach, engine } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    engine.failOn(AFTER_NF3);
    engine.setLines(BEFORE_NF3, [{ score: { cp: 30 }, pv: ['d2d4', 'e5d4'] }]);

    const response = await app.request('/api/games/lichess:recent/chat', ask('why?', 3));

    expect(await responseOf(response)).toEqual({ status: 200, body: { answer: 'Coach answer 1' } });
    expect(groundingOf(coach.prompts[0]?.prompt)).toEqual([
      `The user reached this position by playing 2.Nf3 (from FEN ${BEFORE_NF3}).`,
      'Engine analysis of the move 2.Nf3:',
      '- Best move for the side to move: d4 (win 52.8%); principal line: d4 exd4.',
      '- The move Nf3 is classified as fine (win 52.8% → 52.8%, a drop of 0). The engine prefers d4 instead.',
    ]);
  });

  it('should answer without engine facts when the engine fails or has no legal line', async () => {
    const { app, db, coach, engine } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);
    engine.failOn(AFTER_NF3);
    engine.failOn(BEFORE_NF3);

    const failed = await app.request('/api/games/lichess:recent/chat', ask('why?', 3));
    engine.recover(AFTER_NF3);
    engine.recover(BEFORE_NF3);
    engine.setLines(AFTER_NF3, [{ score: { cp: 0 }, pv: ['a1a1'] }]);
    engine.setLines(BEFORE_NF3, [{ score: { cp: 0 }, pv: ['a1a1'] }]);
    const illegal = await app.request('/api/games/lichess:recent/chat', ask('why?', 3));

    expect(await responseOf(failed)).toEqual({ status: 200, body: { answer: 'Coach answer 1' } });
    expect(await responseOf(illegal)).toEqual({ status: 200, body: { answer: 'Coach answer 2' } });
    expect(coach.prompts.map(({ prompt }) => groundingOf(prompt))).toEqual([
      [`The user reached this position by playing 2.Nf3 (from FEN ${BEFORE_NF3}).`],
      [`The user reached this position by playing 2.Nf3 (from FEN ${BEFORE_NF3}).`],
    ]);
  });

  it('should chat about the start position, the first moves and a ply past the end', async () => {
    const { app, db, coach } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);

    for (const ply of [0, 1, 2, 99]) await app.request('/api/games/lichess:recent/chat', ask('why?', ply));
    const messages = await app.request('/api/games/lichess:recent/chat');

    expect(
      coach.prompts.map(({ prompt }) =>
        prompt.split('\n').filter((line) => /^(Current position|The user reached)/.test(line)),
      ),
    ).toEqual([
      [`Current position the user is viewing (FEN): ${START}`],
      [
        `Current position the user is viewing (FEN): ${AFTER_E4}`,
        `The user reached this position by playing 1.e4 (from FEN ${START}).`,
      ],
      [
        `Current position the user is viewing (FEN): ${BEFORE_NF3}`,
        `The user reached this position by playing 1...e5 (from FEN ${AFTER_E4}).`,
      ],
      [
        `Current position the user is viewing (FEN): ${AFTER_NF3}`,
        `The user reached this position by playing 2.Nf3 (from FEN ${BEFORE_NF3}).`,
      ],
    ]);
    expect(await responseOf(messages)).toEqual({
      status: 200,
      body: [0, 1, 2, 3].flatMap((ply, index) => [
        { role: 'user', ply, text: 'why?', createdAt: TEST_APP_NOW },
        { role: 'coach', ply, text: `Coach answer ${index + 1}`, createdAt: TEST_APP_NOW },
      ]),
    });
  });

  it('should tell the chat my think time on each move, my longest thinks and my average', async () => {
    const { app, db, coach } = await createTestApp();
    await seedMyGames(db, [clockedGame()]);

    await app.request('/api/games/chesscom:clocked/chat', ask('where did I spend most of my time?', 6));

    expect(thinkTimeOf(coach.prompts[0]?.prompt)).toEqual([
      THINK_TIME_HEADER,
      '1.e4 2s (2m58s left), 2.Nf3 13s (2m45s left), 3.Bc4 1m20s (1m25s left)',
      'Longest thinks: 3.Bc4 1m20s, 2.Nf3 13s, 1.e4 2s.',
      'Average 32s per move; 1m25s left after the last move.',
    ]);
  });

  it('should tell the chat my think time as Black', async () => {
    const { app, db, coach } = await createTestApp();
    await seedMyGames(db, [clockedGame({ white: 'rival', black: 'me', mySide: 'black' })]);

    await app.request('/api/games/chesscom:clocked/chat', ask('where did I spend most of my time?', 6));

    expect(thinkTimeOf(coach.prompts[0]?.prompt)).toEqual([
      THINK_TIME_HEADER,
      '1...e5 5s (2m55s left), 2...Nc6 25s (2m30s left), 3...Bc5 10s (2m20s left)',
      'Longest thinks: 2...Nc6 25s, 3...Bc5 10s, 1...e5 5s.',
      'Average 13s per move; 2m20s left after the last move.',
    ]);
  });

  it('should leave out the time spent on my first move if the time control is unknown', async () => {
    const { app, db, coach } = await createTestApp();
    await seedMyGames(db, [clockedGame({ pgn: clockedPgn('-') })]);

    await app.request('/api/games/chesscom:clocked/chat', ask('where did I spend most of my time?', 6));

    expect(thinkTimeOf(coach.prompts[0]?.prompt)).toEqual([
      THINK_TIME_HEADER,
      '1.e4 (2m58s left), 2.Nf3 13s (2m45s left), 3.Bc4 1m20s (1m25s left)',
      'Longest thinks: 3.Bc4 1m20s, 2.Nf3 13s.',
      'Average 47s per move; 1m25s left after the last move.',
    ]);
  });

  it('should not tell the chat any think time if the game has no clocks', async () => {
    const { app, db, coach } = await createTestApp();
    await seedMyGames(db, [myGame('recent', 10)]);

    await app.request('/api/games/lichess:recent/chat', ask('where did I spend most of my time?', 3));

    expect(thinkTimeOf(coach.prompts[0]?.prompt)).toEqual([]);
  });
});

/** Stores a done analysis of game `id` with White winning chances `wins` before each move and at the end. */
async function storeAnalysis(
  db: Database,
  id: string,
  wins: readonly number[],
  moves: readonly z.input<typeof AnalysedMove>[],
  secondBestUci?: string,
) {
  await createSqliteGameAnalysisRepository(db).save({
    gameId: GameId.parse(`lichess:${id}`),
    version: ANALYSIS_VERSION,
    status: 'done',
    updatedAt: TEST_APP_NOW,
    result: GameAnalysisResult.parse({
      ...QUIET_ANALYSIS,
      positions: wins.map((winWhite, index) => ({
        score: { cp: 0 },
        winWhite,
        ...(index === 1 && secondBestUci && { bestUci: secondBestUci }),
      })),
      moves,
    }),
  });
}

/** A blitz game I won with White against `rival`, played `days` before `TEST_APP_NOW`. */
function myGame(id: string, days: number, overrides: Partial<z.input<typeof Game>> = {}): Game {
  return aGame({
    id: `lichess:${id}`,
    url: `https://lichess.org/${id}`,
    playedAt: daysAgo(days),
    white: 'me',
    black: 'rival',
    mySide: 'white',
    whiteRating: 1500,
    blackRating: 1480,
    result: '1-0',
    timeClass: 'blitz',
    pgn: '1. e4 e5 2. Nf3 1-0',
    ...overrides,
  });
}

/** A Chess.com 3+0 game with a clock reading after every move, mine with White by default. */
function clockedGame(overrides: Partial<z.input<typeof Game>> = {}): Game {
  return myGame('clocked', 10, {
    id: 'chesscom:clocked',
    source: 'chesscom',
    url: 'https://www.chess.com/game/live/clocked',
    pgn: clockedPgn('180'),
    ...overrides,
  });
}

function clockedPgn(timeControl: string): string {
  return (
    `[TimeControl "${timeControl}"]\n\n` +
    '1. e4 {[%clk 0:02:58]} e5 {[%clk 0:02:55]} 2. Nf3 {[%clk 0:02:45]} Nc6 {[%clk 0:02:30]} ' +
    '3. Bc4 {[%clk 0:01:25]} Bc5 {[%clk 0:02:20]} 1-0'
  );
}

/** The prompt's think-time block: its header and the lines of moves and totals. */
function thinkTimeOf(prompt: string | undefined): string[] {
  const lines = (prompt ?? '').split('\n');
  const start = lines.findIndex((line) => line.startsWith("The user's think time"));
  const end = lines.findIndex((line) => line.startsWith('Current position'));
  return start < 0 ? [] : lines.slice(start, end);
}

/** Stores `games` as mine, with `me` as my Lichess username. */
async function seedMyGames(db: Database, games: readonly Game[]) {
  await createSqliteSettingsRepository(db).save(MY_SETTINGS);
  await createSqliteGameRepository(db).insert(games);
}

/** How `myGame(id, days)` is listed. */
function listItem(id: string, days: number, overrides: Partial<z.input<typeof GameListItem>> = {}) {
  return GameListItem.parse({
    gameId: `lichess:${id}`,
    source: 'lichess',
    url: `https://lichess.org/${id}`,
    playedAt: daysAgo(days),
    mySide: 'white',
    opponent: 'rival',
    myRating: 1500,
    opponentRating: 1480,
    result: 'win',
    moves: ['e2e4', 'e7e5', 'g1f3'],
    sanMoves: ['e4', 'e5', 'Nf3'],
    ...overrides,
  });
}

function daysAgo(days: number): string {
  return new Date(new Date(TEST_APP_NOW).getTime() - days * 86_400_000).toISOString();
}

async function responseOf(response: Response): Promise<{ status: number; body: unknown }> {
  return { status: response.status, body: await response.json() };
}

function postJson(body: unknown): RequestInit {
  return { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } };
}

function ask(question: string, ply: number): RequestInit {
  return postJson({ question, ply });
}

/** The prompt's speed line and engine facts. */
function groundingOf(prompt: string | undefined): string[] {
  return (prompt ?? '').split('\n').filter((line) => /^(- |Engine analysis|This is a|The user reached)/.test(line));
}
