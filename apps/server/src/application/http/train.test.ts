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
});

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
    lines: createTrainLineRecorder(),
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
