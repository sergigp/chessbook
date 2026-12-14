import { describe, expect, it } from 'vitest';
import { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';
import { DEFAULT_SETTINGS } from '@chessbook/domain/settings/settings';
import { Username } from '@chessbook/domain/settings/username';
import { ANALYSIS_BACKLOG_DAYS, ANALYSIS_VERSION } from '../analysis/analysis-version';
import { FAILED_RETRY_MS } from '../analysis/needs-work';
import { COACH_PROMPT_VERSION } from '../coach/prompts';
import { GameId } from '../games/game-id';
import { CoachModelError } from '../../infrastructure/repositories/claude-cli-coach-model';
import { createSqliteCoachTextRepository } from '../../infrastructure/repositories/sqlite-coach-text-repository';
import { createSqliteGameAnalysisRepository } from '../../infrastructure/repositories/sqlite-game-analysis-repository';
import { createSqliteGameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import { createSqliteSettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import { fixedClock } from '../../infrastructure/shared/clock';
import type { Database } from '../../infrastructure/shared/database';
import { testDatabase } from '../../infrastructure/shared/test-database';
import { fakeCoachModel, failingAnswer, type FakeCoachModel } from '../../infrastructure/testing/fake-coach-model';
import { failureOf } from '../../infrastructure/testing/failure-of';
import { fakeOpeningBook } from '../../infrastructure/testing/fake-opening-book';
import { anAnalysisResult } from '../../infrastructure/testing/game-analysis-builder';
import { aGame } from '../../infrastructure/testing/game-builder';
import { createGameCoach, type GameCoachService } from './game-coach';

const GAME = GameId.parse('lichess:game0001');
const NOW = '2026-12-01T12:00:00.000Z';
const PGN = '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
const AFTER_E5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -';

/** 1 blunder (ply 4), 2 mistakes (0, 2) and 3 inaccuracies (6 and two more). */
const FLAGGED = [
  flag(0, 'mistake', 12),
  flag(2, 'mistake', 14),
  flag(4, 'blunder', 30),
  flag(6, 'inaccuracy', 6),
  flag(8, 'inaccuracy', 5),
  flag(10, 'inaccuracy', 7),
];

const SUMMARY = 'coach lichess:game0001 summary';
/** Every text written for the game by one run of the coach. */
const WRITTEN = {
  availability: 'available',
  status: 'done',
  summary: 'Coach answer 1',
  explanations: [
    { ply: 0, status: 'done', text: 'Coach answer 4' },
    { ply: 2, status: 'done', text: 'Coach answer 3' },
    { ply: 4, status: 'done', text: 'Coach answer 2' },
  ],
};
const AUTO_LABELS = [
  SUMMARY,
  'coach lichess:game0001 ply 4',
  'coach lichess:game0001 ply 2',
  'coach lichess:game0001 ply 0',
];

describe('game coach', () => {
  it('should write the summary then explain my mistakes and blunders worst first', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));

    const labels = await runCoachJobs(coach);

    expect(labels).toEqual(AUTO_LABELS);
    expect(await coach.read(GAME)).toEqual(WRITTEN);
  });

  it('should send the summary facts and the explanation of the move', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const coach = coachOver(db, model, fixedClock(NOW));

    await runCoachJobs(coach);

    expect(model.prompts.map(({ prompt }) => prompt.split('\n').at(-1))).toEqual([
      '</untrusted_data>',
      'User question: Why is 3.Bc4 a blunder, and what was better?',
      'User question: Why is 2.Qh5 a mistake, and what was better?',
      'User question: Why is 1.e4 a mistake, and what was better?',
    ]);
  });

  it('should keep stored texts', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));
    await runCoachJobs(coach);

    const again = await runCoachJobs(coach);

    expect(again).toEqual([]);
    expect(await coach.read(GAME)).toEqual(WRITTEN);
  });

  it('should explain a requested inaccuracy first', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    let kicks = 0;
    const coach = createGameCoach({
      ...coachPortsOf(db),
      model: fakeCoachModel(),
      clock: fixedClock(NOW),
      kick: () => {
        kicks += 1;
      },
    });

    const requested = await coach.request(GAME, { ply: 8 });
    const labels = await runCoachJobs(coach);

    expect(failureOf(requested)).toBeUndefined();
    expect(kicks).toBe(1);
    expect(labels).toEqual(['coach lichess:game0001 ply 8', ...AUTO_LABELS]);
  });

  it('should still explain my mistakes and blunders after explaining requested inaccuracies', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));
    await coach.request(GAME, { ply: 6 });
    await coach.request(GAME, { ply: 8 });
    await coach.request(GAME, { ply: 10 });

    const labels = await runCoachJobs(coach);

    expect(labels).toEqual([
      'coach lichess:game0001 ply 6',
      'coach lichess:game0001 ply 8',
      'coach lichess:game0001 ply 10',
      ...AUTO_LABELS,
    ]);
  });

  it('should write a stored summary again when forced', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));
    await runCoachJobs(coach);

    await coach.request(GAME, { force: true });

    expect(await runCoachJobs(coach)).toEqual([SUMMARY]);
    expect(await coach.read(GAME)).toEqual({ ...WRITTEN, summary: 'Coach answer 5' });
  });

  it('should leave games older than the backlog alone', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db, { playedAt: '2026-08-01T10:00:00.000Z' });
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));

    expect(await runCoachJobs(coach)).toEqual([]);
  });

  it('should do nothing when the coach is off', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db, { aiCoach: false });
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));

    const requested = await coach.request(GAME, {});

    expect(failureOf(requested)).toEqual({
      _tag: 'CoachUnavailable',
      availability: 'off',
      message: 'The AI coach is turned off in Settings',
    });
    expect(await runCoachJobs(coach)).toEqual([]);
    expect(await coach.read(GAME)).toEqual({ availability: 'off', status: 'unavailable', explanations: [] });
  });

  it('should report a missing CLI', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const coach = coachOver(db, model, fixedClock(NOW));
    model.setStatus('missing');

    expect(await runCoachJobs(coach)).toEqual([]);
    expect(await coach.read(GAME)).toEqual({ availability: 'missing', status: 'unavailable', explanations: [] });
  });

  it('should keep a text pending when the CLI turns out signed out', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const coach = coachOver(db, model, fixedClock(NOW));
    model.answerWith(new CoachModelError('signed-out', 'Sign in'));
    const job = await coach.jobs.next();
    model.setStatus('signed-out');

    await job?.run();

    expect(await runCoachJobs(coach)).toEqual([]);
    expect(await coach.read(GAME)).toEqual({ availability: 'signed-out', status: 'unavailable', explanations: [] });
  });

  it('should store a failure and not retry it within the hour', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const coach = coachOver(db, model, fixedClock(NOW));
    model.answerWith(failingAnswer('The coach failed: boom'));

    const labels = await runCoachJobs(coach);

    expect(labels).toEqual(AUTO_LABELS);
    expect(await coach.read(GAME)).toEqual({
      availability: 'available',
      status: 'failed',
      error: 'The coach failed: boom',
      explanations: [
        { ply: 0, status: 'done', text: 'Coach answer 4' },
        { ply: 2, status: 'done', text: 'Coach answer 3' },
        { ply: 4, status: 'done', text: 'Coach answer 2' },
      ],
    });
  });

  it('should trust an availability check for a minute', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const clock = fixedClock(NOW);
    const coach = coachOver(db, model, clock);

    const first = await coach.availability();
    model.setStatus('missing');
    clock.advance(59_999);
    const cached = await coach.availability();
    clock.advance(1);

    expect([first, cached, await coach.availability()]).toEqual(['available', 'available', 'missing']);
  });

  it('should tell the summary how the game ended and its opening', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db, { pgn: `[Termination "Time forfeit"]\n\n${PGN}` });
    const model = fakeCoachModel();
    const coach = createGameCoach({
      ...coachPortsOf(db),
      openingBook: fakeOpeningBook({ [AFTER_E5]: { eco: 'C20', name: "King's Pawn Game" } }),
      model,
      clock: fixedClock(NOW),
      kick: () => undefined,
    });

    await runCoachJobs(coach);

    expect(model.prompts[0]?.prompt.split('\n').filter((line) => /^(Game|Outcome):/.test(line))).toEqual([
      "Game: me vs rival (1-0); King's Pawn Game; rapid time control.",
      'Outcome: you won this game (1-0), on time (a player ran out of clock). The PGN records the termination as "Time forfeit".',
    ]);
  });

  it('should explain a move from the position before it', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const coach = coachOver(db, model, fixedClock(NOW));

    await runCoachJobs(coach);

    expect(model.prompts[1]?.prompt.split('\n').find((line) => line.startsWith('The position before'))).toBe(
      'The position before the move (FEN): r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq -',
    );
  });

  it('should write a text of an older prompt version again', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const texts = createSqliteCoachTextRepository(db);
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));
    await runCoachJobs(coach);
    await texts.saveText({
      gameId: GAME,
      status: 'done',
      text: 'Old summary',
      promptVersion: COACH_PROMPT_VERSION - 1,
      updatedAt: NOW,
    });
    await texts.saveText({
      gameId: GAME,
      ply: 8,
      status: 'pending',
      promptVersion: COACH_PROMPT_VERSION - 1,
      updatedAt: NOW,
    });

    const shown = await coach.read(GAME);
    const labels = await runCoachJobs(coach);

    expect(shown).toEqual({ ...WRITTEN, summary: 'Old summary' });
    expect(labels).toEqual([SUMMARY]);
  });

  it('should retry a failed text an hour after it failed', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const clock = fixedClock(NOW);
    const coach = coachOver(db, model, clock);
    model.answerWith(failingAnswer(), failingAnswer(), failingAnswer(), failingAnswer());
    await runCoachJobs(coach);

    clock.advance(FAILED_RETRY_MS - 1);
    const early = await runCoachJobs(coach);
    clock.advance(1);

    expect(early).toEqual([]);
    expect(await runCoachJobs(coach)).toEqual(AUTO_LABELS);
  });

  it('should skip a game analysed by a previous analysis version', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    await createSqliteGameAnalysisRepository(db).save({
      gameId: GAME,
      version: ANALYSIS_VERSION - 1,
      status: 'done',
      updatedAt: NOW,
      result: anAnalysisResult({ flagged: FLAGGED }),
    });
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));

    expect(await runCoachJobs(coach)).toEqual([]);
  });

  it('should skip a game whose analysis failed', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    await createSqliteGameAnalysisRepository(db).save({
      gameId: GAME,
      version: ANALYSIS_VERSION,
      status: 'failed',
      updatedAt: NOW,
    });
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));

    expect(await runCoachJobs(coach)).toEqual([]);
  });

  it('should skip a game that is not mine', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const other = aGame({
      id: GameId.parse('lichess:other001'),
      pgn: PGN,
      white: 'x',
      black: 'y',
      mySide: 'white',
      playedAt: '2026-11-30T11:00:00.000Z',
    });
    await createSqliteGameRepository(db).insert([other]);
    await createSqliteGameAnalysisRepository(db).save({
      gameId: other.id,
      version: ANALYSIS_VERSION,
      status: 'done',
      updatedAt: NOW,
      result: anAnalysisResult({ flagged: FLAGGED }),
    });
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));

    expect(await runCoachJobs(coach)).toEqual(AUTO_LABELS);
  });

  it('should write the requested texts earliest request first', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const clock = fixedClock(NOW);
    const coach = coachOver(db, fakeCoachModel(), clock);
    await coach.request(GAME, { ply: 6 });
    clock.advance(1000);
    await coach.request(GAME, { ply: 8 });
    clock.advance(1000);
    await coach.request(GAME, { ply: 6 });

    expect(await runCoachJobs(coach)).toEqual([
      'coach lichess:game0001 ply 8',
      'coach lichess:game0001 ply 6',
      ...AUTO_LABELS,
    ]);
  });

  it('should coach a game at the edge of the backlog', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db, {
      playedAt: new Date(new Date(NOW).getTime() - ANALYSIS_BACKLOG_DAYS * 86_400_000).toISOString(),
    });
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));

    expect(await runCoachJobs(coach)).toEqual(AUTO_LABELS);
  });

  it('should coach an older game whose analysis was requested', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db, { playedAt: '2026-08-01T10:00:00.000Z' });
    await createSqliteGameAnalysisRepository(db).save({
      gameId: GAME,
      version: ANALYSIS_VERSION,
      status: 'done',
      updatedAt: NOW,
      requestedAt: NOW,
      result: anAnalysisResult({ flagged: FLAGGED }),
    });
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));

    expect(await runCoachJobs(coach)).toEqual([SUMMARY]);
  });

  it('should fail to explain a move that is not one of my flagged moves', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const coach = coachOver(db, model, fixedClock(NOW));

    await coach.request(GAME, { ply: 1 });
    const labels = await runCoachJobs(coach);

    expect(labels).toEqual(['coach lichess:game0001 ply 1', ...AUTO_LABELS]);
    expect(model.prompts.map(({ prompt }) => prompt.split('\n').at(-1))).toEqual([
      '</untrusted_data>',
      'User question: Why is 3.Bc4 a blunder, and what was better?',
      'User question: Why is 2.Qh5 a mistake, and what was better?',
      'User question: Why is 1.e4 a mistake, and what was better?',
    ]);
    expect(await coach.read(GAME)).toEqual({
      ...WRITTEN,
      explanations: [
        { ply: 0, status: 'done', text: 'Coach answer 4' },
        { ply: 1, status: 'failed', error: 'Not one of your flagged moves' },
        { ply: 2, status: 'done', text: 'Coach answer 3' },
        { ply: 4, status: 'done', text: 'Coach answer 2' },
      ],
    });
  });

  it('should keep a text pending without an error when the CLI turns out missing', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const coach = coachOver(db, model, fixedClock(NOW));
    model.answerWith(new CoachModelError('missing', 'Install the CLI'));
    const job = await coach.jobs.next();
    model.setStatus('missing');

    await job?.run();

    expect(await coach.read(GAME)).toEqual({ availability: 'missing', status: 'unavailable', explanations: [] });
  });

  it('should show a pending summary before the coach writes it', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));

    expect(await coach.read(GAME)).toEqual({ availability: 'available', status: 'pending', explanations: [] });
  });

  it('should show a written summary while the coach is unavailable', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const clock = fixedClock(NOW);
    const coach = coachOver(db, model, clock);
    await coach.read(GAME);
    await runCoachJobs(coach);
    model.setStatus('missing');
    clock.advance(60_000);

    expect(await coach.read(GAME)).toEqual({ ...WRITTEN, availability: 'missing' });
  });

  it('should keep a written summary when asked again without force', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    let kicks = 0;
    const coach = createGameCoach({
      ...coachPortsOf(db),
      model: fakeCoachModel(),
      clock: fixedClock(NOW),
      kick: () => {
        kicks += 1;
      },
    });
    await runCoachJobs(coach);

    const requested = await coach.request(GAME, {});

    expect(failureOf(requested)).toBeUndefined();
    expect(await runCoachJobs(coach)).toEqual([]);
    expect(kicks).toBe(1);
  });

  it('should fail to request the coach of an unknown game', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const coach = coachOver(db, fakeCoachModel(), fixedClock(NOW));

    const requested = await coach.request(GameId.parse('lichess:missing1'), {});

    expect(failureOf(requested)).toEqual({
      _tag: 'GameNotFound',
      gameId: 'lichess:missing1',
      message: 'Game lichess:missing1 not found',
    });
  });

  it('should fail to request the coach while signed out', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const coach = coachOver(db, model, fixedClock(NOW));
    model.setStatus('signed-out');

    const requested = await coach.request(GAME, {});

    expect(failureOf(requested)).toEqual({
      _tag: 'CoachUnavailable',
      availability: 'signed-out',
      message: 'Sign in to the Claude CLI (run `claude` in a terminal) to get AI coaching',
    });
  });

  it('should write a failed summary again on request', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const coach = coachOver(db, model, fixedClock(NOW));
    model.answerWith(failingAnswer());
    await runCoachJobs(coach);

    await coach.request(GAME, {});

    expect(await runCoachJobs(coach)).toEqual([SUMMARY]);
    expect(await coach.read(GAME)).toEqual({ ...WRITTEN, summary: 'Coach answer 5' });
  });

  it('should give an explanation the chat timeout and a summary the longer default', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const coach = coachOver(db, model, fixedClock(NOW));

    await runCoachJobs(coach);

    expect(model.prompts.map((prompt) => prompt.timeoutMs)).toEqual([undefined, 120_000, 120_000, 120_000]);
  });

  it('should pause the coach for half an hour when the usage limit is reached and keep the text pending', async () => {
    const db = await testDatabase();
    await seedAnalysedGame(db);
    const model = fakeCoachModel();
    const clock = fixedClock(NOW);
    const coach = coachOver(db, model, clock);
    model.answerWith(new CoachModelError('limit', 'Your Claude usage limit looks exhausted'));

    const paused = await runCoachJobs(coach);
    const shown = await coach.read(GAME);
    clock.advance(29 * 60_000);
    const stillPaused = await runCoachJobs(coach);
    clock.advance(60_000);
    const resumed = await runCoachJobs(coach);

    expect(paused).toEqual([SUMMARY]);
    expect(shown).toEqual({ availability: 'available', status: 'pending', explanations: [] });
    expect(stillPaused).toEqual([]);
    expect(resumed).toEqual(AUTO_LABELS);
  });
});

/** Stores my game (`PGN` by default) with its finished analysis flagging `FLAGGED`, and settings with the coach on. */
async function seedAnalysedGame(
  db: Database,
  options: { readonly playedAt?: string; readonly aiCoach?: boolean; readonly pgn?: string } = {},
) {
  await createSqliteGameRepository(db).insert([
    aGame({
      pgn: options.pgn ?? PGN,
      white: 'me',
      black: 'rival',
      mySide: 'white',
      playedAt: options.playedAt ?? '2026-11-30T10:00:00.000Z',
    }),
  ]);
  await createSqliteSettingsRepository(db).save({
    ...DEFAULT_SETTINGS,
    lichessUsername: Username.parse('me'),
    aiCoach: options.aiCoach ?? true,
  });
  await createSqliteGameAnalysisRepository(db).save({
    gameId: GAME,
    version: ANALYSIS_VERSION,
    status: 'done',
    updatedAt: NOW,
    result: anAnalysisResult({
      flagged: FLAGGED,
      counts: {
        white: { blunders: 1, mistakes: 2, inaccuracies: 3 },
        black: { blunders: 0, mistakes: 0, inaccuracies: 0 },
      },
    }),
  });
}

/** The coach over the asserted `model` and `clock`; its other ports are the real repositories of `db` and fakes. */
function coachOver(db: Database, model: FakeCoachModel, clock: ReturnType<typeof fixedClock>) {
  return createGameCoach({ ...coachPortsOf(db), model, clock, kick: () => undefined });
}

function coachPortsOf(db: Database) {
  return {
    games: createSqliteGameRepository(db),
    analyses: createSqliteGameAnalysisRepository(db),
    texts: createSqliteCoachTextRepository(db),
    settings: createSqliteSettingsRepository(db),
    openingBook: fakeOpeningBook(),
  };
}

/** Runs coach jobs until none is left (at most 20); returns their labels. */
async function runCoachJobs(coach: GameCoachService): Promise<string[]> {
  const labels: string[] = [];
  for (let job = await coach.jobs.next(); job && labels.length < 20; job = await coach.jobs.next()) {
    labels.push(job.label);
    await job.run();
  }
  return labels;
}

function flag(ply: number, classification: MoveClassification, drop: number): FlaggedMove {
  return FlaggedMove.parse({
    ply,
    side: 'white',
    san: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'][ply] ?? 'e4',
    uci: 'e2e4',
    classification,
    winBefore: 60,
    winAfter: 60 - drop,
    bestSan: 'd4',
    bestUci: 'd2d4',
    facts: { bestLine: ['d4'], alternatives: [], refutation: ['d5'] },
  });
}
