import { describe, expect, it } from 'vitest';
import { START_EPD, type Epd } from '@chessbook/domain/chess/epd';
import { playLine } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import { Username } from '@chessbook/domain/settings/username';
import { DEFAULT_SETTINGS } from '@chessbook/domain/settings/settings';
import { createTrainAnswerer } from '../../domain/services/train-answerer';
import { createTrainCatalogLoader } from '../../domain/services/train-catalog-loader';
import { createTrainLineRecorder } from '../../domain/services/train-line-recorder';
import { createTrainOverviewReader } from '../../domain/services/train-overview-reader';
import { createTrainSessionStarter } from '../../domain/services/train-session-starter';
import { createSqliteEvaluationRepository } from '../../infrastructure/repositories/sqlite-evaluation-repository';
import { createSqliteGameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import { createSqliteRepertoireMoveRepository } from '../../infrastructure/repositories/sqlite-repertoire-move-repository';
import { createSqliteSettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import { createSqliteTrainAnswerLogRepository } from '../../infrastructure/repositories/sqlite-train-answer-log-repository';
import { createSqliteTrainCardRepository } from '../../infrastructure/repositories/sqlite-train-card-repository';
import { createSqliteTrainLineRepository } from '../../infrastructure/repositories/sqlite-train-line-repository';
import { fixedClock } from '../../infrastructure/shared/clock';
import type { Database } from '../../infrastructure/shared/database';
import { openDatabaseUnmigrated } from '../../infrastructure/testing/unmigrated-database';
import { testDatabase } from '../../infrastructure/shared/test-database';
import { aGame } from '../../infrastructure/testing/game-builder';
import { aTrainLine } from '../../infrastructure/testing/train-line-builder';
import { trainRouter } from './train';

const NOW = '2026-12-01T12:00:00.000Z';

describe('train routes', () => {
  it('should report nothing to train without a configured username', async () => {
    const db = await testDatabase();
    await createSqliteGameRepository(db).insert([aGame()]);
    const app = trainRouterWith(db);

    const response = await app.request('/overview');

    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 200,
      body: { totalGames: 0, analysedGames: 0, duePuzzles: 0, streak: 0, work: [] },
    });
  });

  it('should count only the 100 most recent games of my usernames', async () => {
    const db = await testDatabase();
    await connectMe(db);
    const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString();
    await createSqliteGameRepository(db).insert([
      aGame({ id: 'lichess:old', playedAt: day(1), pgn: '1. d4 *' }),
      ...Array.from({ length: 100 }, (_, n) => aGame({ id: `lichess:${n}`, playedAt: day(n + 2), pgn: '1. e4 *' })),
      aGame({ id: 'lichess:foreign', white: 'other', playedAt: day(200), pgn: '1. c4 *' }),
    ]);
    const app = trainRouterWith(db);

    const body = (await (await app.request('/overview')).json()) as { totalGames: number; work: { epd: string }[] };

    const outside = [epdAfter(['d2d4']), epdAfter(['c2c4'])];
    expect({
      totalGames: body.totalGames,
      outside: body.work.filter(({ epd }) => outside.includes(epd as Epd)),
    }).toEqual({
      totalGames: 100,
      outside: [],
    });
  });

  it('should report a game as analysed once its positions are scored and its lines stored', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await createSqliteGameRepository(db).insert([
      aGame({ id: 'lichess:done', pgn: '1. e4 *' }),
      aGame({ id: 'lichess:pending', pgn: '1. d4 *' }),
    ]);
    await storeScores(db, [
      [START_EPD, 20],
      [epdAfter(['e2e4']), -300],
    ]);
    await createSqliteTrainLineRepository(db, fixedClock(NOW)).save(aTrainLine({ moves: ['d2d4'] }));
    const app = trainRouterWith(db);

    const body = (await (await app.request('/overview')).json()) as { totalGames: number; analysedGames: number };

    expect({ totalGames: body.totalGames, analysedGames: body.analysedGames }).toEqual({
      totalGames: 2,
      analysedGames: 1,
    });
  });

  it('should list the unscored positions of the newest unanalysed game', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await createSqliteGameRepository(db).insert([
      aGame({ id: 'lichess:older', playedAt: '2026-11-01T10:00:00.000Z', pgn: '1. c4 *' }),
      aGame({ id: 'lichess:newer', playedAt: '2026-11-02T10:00:00.000Z', pgn: '1. e4 e5 *' }),
    ]);
    const app = trainRouterWith(db);

    expect(await workOf(app)).toEqual([
      { kind: 'position', epd: START_EPD },
      { kind: 'position', epd: epdAfter(['e2e4']) },
      { kind: 'position', epd: epdAfter(['e2e4', 'e7e5']) },
    ]);
  });

  it('should skip positions scored by a pgn annotation or by the rules', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await createSqliteGameRepository(db).insert([
      aGame({ pgn: '1. f3 { [%eval -0.5] } e5 2. g4 { [%eval #-1] } Qh4# 0-1' }),
    ]);
    const app = trainRouterWith(db);

    expect(await workOf(app)).toEqual([
      { kind: 'position', epd: START_EPD },
      { kind: 'position', epd: epdAfter(['f2f3', 'e7e5']) },
    ]);
  });

  it('should list the missing lines once every position is scored', async () => {
    const db = await testDatabase();
    await connectMe(db);
    const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
    const quiet = Array.from({ length: 5 }, (_, n) => `${2 * n + 1}. Nf3 Nf6 ${2 * n + 2}. Ng1 Ng8`).join(' ');
    await createSqliteGameRepository(db).insert([
      aGame({ pgn: `1. e4 e5 ${quiet.replace(/(\d+)\./g, (_, n) => `${Number(n) + 1}.`)} *` }),
    ]);
    const sans = ['e2e4', 'e7e5', ...Array.from({ length: 5 }, () => shuffle).flat()];
    const epds = [START_EPD, ...(playLine(sans as Uci[]) ?? []).map((move) => move.epdAfter)];
    // 1.e4 throws the game away, everything after is level
    await storeScores(db, [...epds.map((epd) => [epd, -200] as const), [START_EPD, 0]]);
    const app = trainRouterWith(db);

    expect(await workOf(app)).toEqual([
      { kind: 'line', epd: START_EPD, maxMoves: 3 },
      { kind: 'line', epd: epds[16], maxMoves: 1 },
    ]);
  });

  it('should list no work once every recent game is analysed', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await createSqliteGameRepository(db).insert([aGame({ pgn: '1. e4 { [%eval 0.2] } *' })]);
    await storeScores(db, [[START_EPD, 20]]);
    const app = trainRouterWith(db);

    expect(await workOf(app)).toEqual([]);
  });

  it('should record a line', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await createSqliteGameRepository(db).insert([aGame({ pgn: '1. e4 *' })]);
    await storeScores(db, [
      [START_EPD, 20],
      [epdAfter(['e2e4']), -300],
    ]);
    const app = trainRouterWith(db);

    const response = await postLine(app, { epd: START_EPD, moves: ['d2d4'], scores: [{ cp: 30 }] });

    expect(response.status).toEqual(204);
    expect(await (await app.request('/overview')).json()).toEqual({
      totalGames: 1,
      analysedGames: 1,
      duePuzzles: 1,
      streak: 0,
      work: [],
    });
  });

  it('should replace the line of a position', async () => {
    const db = await testDatabase();
    const app = trainRouterWith(db);
    await postLine(app, { epd: START_EPD, moves: ['d2d4'], scores: [{ cp: 30 }] });

    const response = await postLine(app, { epd: START_EPD, moves: ['e2e4'], scores: [{ cp: 40 }] });

    expect(response.status).toEqual(204);
    const lines = await createSqliteTrainLineRepository(db, fixedClock(NOW)).findMany([START_EPD]);
    expect([...lines.values()]).toEqual([aTrainLine({ moves: ['e2e4'], scores: [{ cp: 40 }] })]);
  });

  it('should fail to record a line with an illegal move', async () => {
    const db = await testDatabase();
    const app = trainRouterWith(db);

    const response = await postLine(app, { epd: START_EPD, moves: ['e2e5'], scores: [{ cp: 30 }] });

    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 400,
      body: { error: 'Illegal move' },
    });
    expect([...(await createSqliteTrainLineRepository(db, fixedClock(NOW)).findMany([START_EPD]))]).toEqual([]);
  });

  it('should fail to record a line whose scores do not match its moves', async () => {
    const app = trainRouterWith(await openDatabaseUnmigrated());

    const response = await postLine(app, { epd: START_EPD, moves: ['e2e4', 'e7e5', 'g1f3'], scores: [{ cp: 30 }] });

    expect(response.status).toEqual(400);
  });
});

function postLine(app: ReturnType<typeof trainRouterWith>, body: unknown) {
  return app.request('/lines', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function workOf(app: ReturnType<typeof trainRouterWith>): Promise<unknown> {
  const body = (await (await app.request('/overview')).json()) as { work: unknown };
  return body.work;
}

function trainRouterWith(db: Database) {
  const clock = fixedClock(NOW);
  const catalog = createTrainCatalogLoader({
    settings: createSqliteSettingsRepository(db),
    games: createSqliteGameRepository(db),
    evaluations: createSqliteEvaluationRepository(db, clock),
    lines: createSqliteTrainLineRepository(db, clock),
    repertoireMoves: createSqliteRepertoireMoveRepository(db),
  });
  const cards = createSqliteTrainCardRepository(db);
  const logs = createSqliteTrainAnswerLogRepository(db);
  return trainRouter({
    overview: createTrainOverviewReader({ catalog, cards, logs, clock }),
    starter: createTrainSessionStarter(),
    lines: createTrainLineRecorder({ lines: createSqliteTrainLineRepository(db, clock) }),
    answerer: createTrainAnswerer(),
  });
}

async function connectMe(db: Database): Promise<void> {
  await createSqliteSettingsRepository(db).save({ ...DEFAULT_SETTINGS, lichessUsername: Username.parse('me') });
}

async function storeScores(db: Database, scores: readonly (readonly [Epd, number])[]): Promise<void> {
  const evaluations = createSqliteEvaluationRepository(db, fixedClock(NOW));
  for (const [epd, cp] of scores) await evaluations.save(epd, { cp, depth: 12, source: 'browser' });
}

function epdAfter(line: readonly Uci[] | readonly string[]): Epd {
  const epd = playLine(line as Uci[])?.at(-1)?.epdAfter;
  if (!epd) throw new Error('illegal line');
  return epd;
}
