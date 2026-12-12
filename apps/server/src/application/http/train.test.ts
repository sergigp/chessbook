import { describe, expect, it } from 'vitest';
import { START_EPD, type Epd } from '@chessbook/domain/chess/epd';
import { legalUcis, playLine, type PlayedMove } from '@chessbook/domain/chess/position';
import { Evaluation } from '@chessbook/domain/explorer/evaluation';
import { Repertoire } from '@chessbook/domain/repertoire/repertoire';
import { RepertoireMove } from '@chessbook/domain/repertoire/repertoire-move';
import { TrainPuzzleKind } from '@chessbook/domain/train/train-puzzle-kind';
import { CHECKMATE_CP } from '@chessbook/domain/train/win-chance';
import { TrainSession } from '@chessbook/domain/train/train-session';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { z } from 'zod';
import { Username } from '@chessbook/domain/settings/username';
import { DEFAULT_SETTINGS } from '@chessbook/domain/settings/settings';
import { pliesOf } from '../../domain/games/game-plies';
import type { RandomSource } from '../../domain/practice/practice-engine';
import { createTrainAnswerer } from '../../domain/services/train-answerer';
import { createTrainCatalogLoader } from '../../domain/services/train-catalog-loader';
import { createTrainLineRecorder } from '../../domain/services/train-line-recorder';
import { createTrainOverviewReader } from '../../domain/services/train-overview-reader';
import { createTrainSessionStarter } from '../../domain/services/train-session-starter';
import { createSqliteEvaluationRepository } from '../../infrastructure/repositories/sqlite-evaluation-repository';
import { createSqliteGameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import { createSqliteRepertoireMoveRepository } from '../../infrastructure/repositories/sqlite-repertoire-move-repository';
import { createSqliteRepertoireRepository } from '../../infrastructure/repositories/sqlite-repertoire-repository';
import { createSqliteSettingsRepository } from '../../infrastructure/repositories/sqlite-settings-repository';
import { createSqliteTrainAnswerLogRepository } from '../../infrastructure/repositories/sqlite-train-answer-log-repository';
import { createSqliteTrainCardRepository } from '../../infrastructure/repositories/sqlite-train-card-repository';
import { createSqliteTrainLineRepository } from '../../infrastructure/repositories/sqlite-train-line-repository';
import { fixedClock } from '../../infrastructure/shared/clock';
import type { Database } from '../../infrastructure/shared/database';
import { openDatabaseUnmigrated } from '../../infrastructure/testing/unmigrated-database';
import { testDatabase } from '../../infrastructure/shared/test-database';
import { aGame } from '../../infrastructure/testing/game-builder';
import { aTrainCard } from '../../infrastructure/testing/train-card-builder';
import { aTrainLine } from '../../infrastructure/testing/train-line-builder';
import { trainRouter } from './train';

const NOW = '2026-12-01T12:00:00.000Z';
/** Well-formed but not a legal position: no kings. */
const NO_KINGS = '8/8/8/8/8/8/8/8 w - -';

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

  it('should count a position scored by a train evaluation', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await createSqliteGameRepository(db).insert([aGame({ id: 'lichess:done', pgn: '1. e4 *' })]);
    const evaluations = createSqliteEvaluationRepository(db, fixedClock(NOW));
    await evaluations.save(START_EPD, { cp: 20, depth: 12, source: 'train' });
    await evaluations.save(epdAfter(['e2e4']), { cp: -300, depth: 12, source: 'train' });
    await createSqliteTrainLineRepository(db, fixedClock(NOW)).save(aTrainLine({ moves: ['d2d4'] }));
    const app = trainRouterWith(db);

    const response = await app.request('/overview');
    const session = await startSession(app);

    expect(await response.json()).toEqual({ totalGames: 1, analysedGames: 1, duePuzzles: 1, streak: 0, work: [] });
    expect(session.puzzles.map(({ id, kind }) => ({ id, kind }))).toEqual([{ id: START_EPD, kind: 'blunder' }]);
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

  it('should score a checkmate I deliver as won', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await createSqliteGameRepository(db).insert([
      aGame({
        mySide: 'black',
        white: 'rival',
        black: 'me',
        result: '0-1',
        pgn: '1. f3 { [%eval -0.5] } e5 2. g4 { [%eval #-1] } Qh4# 0-1',
      }),
      aGame({
        id: 'lichess:game0002',
        pgn: '1. e4 { [%eval 0.3] } e5 { [%eval 0.3] } 2. Bc4 { [%eval 0.3] } Nc6 { [%eval 0.3] } 3. Qh5 { [%eval 0.3] } Nf6 { [%eval #1] } 4. Qxf7# 1-0',
      }),
    ]);
    await storeScores(db, [
      [START_EPD, 0],
      [epdAfter(['f2f3', 'e7e5']), -50],
    ]);
    const app = trainRouterWith(db);

    const response = await app.request('/overview');

    expect(await response.json()).toEqual({ totalGames: 2, analysedGames: 2, duePuzzles: 0, streak: 0, work: [] });
  });

  it('should score a stalemate as even', async () => {
    const db = await testDatabase();
    await connectMe(db);
    // Sam Loyd's ten-move stalemate
    const pgn =
      '1. e3 a5 2. Qh5 Ra6 3. Qxa5 h5 4. h4 Rah6 5. Qxc7 f6 6. Qxd7+ Kf7 7. Qxb7 Qd3 8. Qxb8 Qh7 9. Qxc8 Kg6 10. Qe6 1/2-1/2';
    await createSqliteGameRepository(db).insert([aGame({ result: '1/2-1/2', pgn })]);
    const plies = pliesOf(pgn);
    await storeScores(
      db,
      [START_EPD, ...plies.slice(0, -1).map((move) => move.epdAfter)].map((epd) => [epd, 0]),
    );
    const app = trainRouterWith(db);

    expect(await workOf(app)).toEqual([{ kind: 'line', epd: plies[16]?.epdBefore, maxMoves: 1 }]);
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

  it('should list only the lines still missing', async () => {
    const db = await testDatabase();
    await connectMe(db);
    const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
    const quiet = Array.from({ length: 5 }, (_, n) => `${2 * n + 1}. Nf3 Nf6 ${2 * n + 2}. Ng1 Ng8`).join(' ');
    await createSqliteGameRepository(db).insert([
      aGame({ pgn: `1. e4 e5 ${quiet.replace(/(\d+)\./g, (_, n) => `${Number(n) + 1}.`)} *` }),
    ]);
    const sans = ['e2e4', 'e7e5', ...Array.from({ length: 5 }, () => shuffle).flat()];
    const epds = [START_EPD, ...(playLine(sans as Uci[]) ?? []).map((move) => move.epdAfter)];
    await storeScores(db, [...epds.map((epd) => [epd, -200] as const), [START_EPD, 0]]);
    await createSqliteTrainLineRepository(db, fixedClock(NOW)).save(aTrainLine({ epd: START_EPD, moves: ['d2d4'] }));
    const app = trainRouterWith(db);

    expect(await workOf(app)).toEqual([{ kind: 'line', epd: epds[16], maxMoves: 1 }]);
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

    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 400,
      body: { error: 'Invalid request: A line ends on my move and has one score per move of mine' },
    });
  });

  it('should fail to record a line for an illegal position', async () => {
    const db = await testDatabase();
    const app = trainRouterWith(db);

    const response = await postLine(app, { epd: NO_KINGS, moves: ['e2e4'], scores: [{ cp: 30 }] });

    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 400,
      body: { error: 'Illegal position' },
    });
    expect([...(await createSqliteTrainLineRepository(db, fixedClock(NOW)).findMany([NO_KINGS as Epd]))]).toEqual([]);
  });

  it('should start a session mixing the kinds of due positions', async () => {
    const db = await testDatabase();
    await seedPositions(db, { blunder: 5, 'missed-chance': 5, ordinary: 5, opening: 5 });
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(countKinds(session)).toEqual({ blunder: 3, 'missed-chance': 2, ordinary: 3, opening: 2 });
  });

  it('should fill a short kind with other due positions', async () => {
    const db = await testDatabase();
    const epds = await seedPositions(db, { blunder: 5, 'missed-chance': 0, ordinary: 5, opening: 5 });
    const app = trainRouterWith(db);

    const session = await startSession(app);

    // by kind, newest game first, then the other due positions
    expect(session.puzzles.map(({ id }) => id)).toEqual([4, 3, 2, 9, 8, 7, 14, 13, 12, 11].map((index) => epds[index]));
  });

  it('should start an empty session when nothing is due', async () => {
    const db = await testDatabase();
    const [epd] = await seedPositions(db, { blunder: 1 });
    await createSqliteTrainCardRepository(db).save(aTrainCard({ epd, dueAt: '2026-12-04T12:00:00.000Z' }));
    const app = trainRouterWith(db);

    expect(await startSession(app)).toEqual({ streak: 0, puzzles: [] });
  });

  it('should put a failed position ahead of new ones', async () => {
    const db = await testDatabase();
    const epds = await seedPositions(db, { blunder: 12 });
    // the oldest game's position would come last as a new one
    await createSqliteTrainCardRepository(db).save(aTrainCard({ epd: epds[0], dueAt: '2026-11-30T12:00:00.000Z' }));
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(session.puzzles.map(({ id }) => id)).toEqual([epds[0], ...epds.slice(3).toReversed()]);
  });

  it('should take answered positions by earliest due time', async () => {
    const db = await testDatabase();
    const epds = await seedPositions(db, { blunder: 12 });
    const cards = createSqliteTrainCardRepository(db);
    await cards.save(aTrainCard({ epd: epds[5], dueAt: '2026-11-29T12:00:00.000Z' }));
    await cards.save(aTrainCard({ epd: epds[6], dueAt: '2026-11-30T12:00:00.000Z' }));
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(session.puzzles.map(({ id }) => id)).toEqual([5, 6, 11, 10, 9, 8, 7, 4, 3, 2].map((index) => epds[index]));
  });

  it('should shuffle the session positions', async () => {
    const db = await testDatabase();
    const epds = await seedPositions(db, { blunder: 3 });
    const keys = [0.5, 0.1, 0.9];
    const app = trainRouterWith(db, () => keys.shift() ?? 0);

    const session = await startSession(app);

    // newest first (keys 0.5, 0.1, 0.9), then by key
    expect(session.puzzles.map(({ id }) => id)).toEqual([epds[1], epds[2], epds[0]]);
  });

  it('should keep one position per board position', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await seedRepertoire(db);
    const deviation = { repertoireId: 'white', kind: 'mistake', ply: 2, expectedUci: 'g1f3' } as const;
    await createSqliteGameRepository(db).insert([
      aGame({ id: 'lichess:older', playedAt: '2026-11-01T10:00:00.000Z', pgn: '1. e4 e5 2. Bc4 *', review: deviation }),
      aGame({ id: 'lichess:newer', playedAt: '2026-11-02T10:00:00.000Z', pgn: '1. e4 e5 2. Bc4 *', review: deviation }),
    ]);
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(session.puzzles.map(({ kind, game }) => [kind, game.id])).toEqual([['opening', 'lichess:newer']]);
  });

  it('should prefer an opening position, then a missed chance, a blunder and an ordinary one', async () => {
    const db = await testDatabase();
    await connectMe(db);
    // every game reaches the same position at ply 16, its training position of a different kind (oldest first)
    const before = ['a2a3', 'a7a6', ...Array.from({ length: 4 }, () => ['g1f3', 'g8f6', 'f3g1', 'f6g8']).flat()].slice(
      0,
      16,
    ) as Uci[];
    const moves = playLine([...before, 'f3g1'] as Uci[]) ?? [];
    const position = epdAfter(before);
    const level = Array.from({ length: 17 }, () => -2);
    await createSqliteRepertoireRepository(db).insert(
      Repertoire.parse({ id: 'white', name: 'White', side: 'white', createdAt: NOW }),
    );
    await createSqliteRepertoireMoveRepository(db).insert([repertoireMove('move-0', [...before, 'e2e4'])]);
    await createSqliteGameRepository(db).insert([
      aGame({
        id: 'lichess:opening',
        playedAt: '2026-11-01T10:00:00.000Z',
        pgn: annotatedPgn(moves, level),
        review: { repertoireId: 'white', kind: 'mistake', ply: 16, expectedUci: 'e2e4' },
      }),
      aGame({
        id: 'lichess:missed',
        playedAt: '2026-11-02T10:00:00.000Z',
        pgn: annotatedPgn(moves, level.with(15, 2)),
      }),
      aGame({
        id: 'lichess:blunder',
        playedAt: '2026-11-03T10:00:00.000Z',
        pgn: annotatedPgn(moves, level.with(16, -6)),
      }),
      aGame({ id: 'lichess:ordinary', playedAt: '2026-11-04T10:00:00.000Z', pgn: annotatedPgn(moves, level) }),
    ]);
    await storeScores(db, [[START_EPD, -200]]);
    await createSqliteTrainLineRepository(db, fixedClock(NOW)).save(aTrainLine({ epd: position, moves: ['e2e4'] }));
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(session.puzzles.map(({ id, kind, game }) => [id, kind, game.id])).toEqual([
      [position, 'opening', 'lichess:opening'],
    ]);
  });

  it('should describe a blunder with its game, solution and known moves', async () => {
    const db = await testDatabase();
    await connectMe(db);
    const line = ['e2e4', 'e7e5'];
    await createSqliteGameRepository(db).insert([
      aGame({
        pgn: '1. e4 e5 2. Ke2 *',
        timeClass: 'blitz',
        blackRating: 1490,
      }),
    ]);
    await storeScores(db, [
      [START_EPD, 20],
      [epdAfter(['e2e4']), 20],
      [epdAfter(line), 50],
      [epdAfter([...line, 'e1e2']), -200],
      [epdAfter([...line, 'g1f3']), 45],
    ]);
    await createSqliteTrainLineRepository(db, fixedClock(NOW)).save(
      aTrainLine({ epd: epdAfter(line), moves: ['g1f3', 'b8c6', 'f1c4'], scores: [{ cp: 50 }, { cp: 45 }] }),
    );
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(session).toEqual({
      streak: 0,
      puzzles: [
        {
          id: epdAfter(line),
          kind: 'blunder',
          game: {
            id: 'lichess:game0001',
            source: 'lichess',
            url: 'https://lichess.org/game0001',
            playedAt: '2026-11-10T10:00:00.000Z',
            timeClass: 'blitz',
            opponentName: 'rival',
            opponentRating: 1490,
          },
          mySide: 'white',
          line,
          playedUci: 'e1e2',
          playedSan: 'Ke2',
          solution: ['g1f3', 'b8c6', 'f1c4'],
          bestScores: [{ cp: 50 }, { cp: 45 }],
          repertoireUcis: [],
          // in the order of the legal moves
          knownMoves: [
            { uci: 'e1e2', score: { cp: -200 } },
            { uci: 'g1f3', score: { cp: 45 } },
          ],
        },
      ],
    });
  });

  it('should know the moves scored by an evaluation, by the game annotation of my move or by the rules', async () => {
    const db = await testDatabase();
    await connectMe(db);
    // Fool's mate missed: 2...d6 instead of 2...Qh4#
    await createSqliteRepertoireRepository(db).insert(
      Repertoire.parse({ id: 'black', name: 'Black', side: 'black', createdAt: NOW }),
    );
    await createSqliteRepertoireMoveRepository(db).insert([
      repertoireMove('move-0', ['f2f3', 'e7e5', 'g2g4', 'd8h4'], { repertoireId: 'black' }),
    ]);
    await createSqliteGameRepository(db).insert([
      aGame({
        mySide: 'black',
        white: 'rival',
        black: 'me',
        result: '1-0',
        pgn: '1. f3 e5 { [%eval 0.3] } 2. g4 d6 { [%eval 1.5] } *',
        review: { repertoireId: 'black', kind: 'mistake', ply: 3, expectedUci: 'd8h4' },
      }),
    ]);
    const line = ['f2f3', 'e7e5', 'g2g4'];
    const evaluations = createSqliteEvaluationRepository(db, fixedClock(NOW));
    await evaluations.save(epdAfter([...line, 'b8c6']), Evaluation.parse({ mate: -4, depth: 12, source: 'browser' }));
    await storeScores(db, [[epdAfter([...line, 'g8f6']), -30]]);
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(session).toEqual({
      streak: 0,
      puzzles: [
        {
          id: epdAfter(line),
          kind: 'opening',
          game: {
            id: 'lichess:game0001',
            source: 'lichess',
            url: 'https://lichess.org/game0001',
            playedAt: '2026-11-10T10:00:00.000Z',
            timeClass: 'rapid',
            opponentName: 'rival',
            opponentRating: 1500,
          },
          mySide: 'black',
          line,
          playedUci: 'd7d6',
          playedSan: 'd6',
          solution: ['d8h4'],
          bestScores: [],
          repertoireUcis: ['d8h4'],
          // in the order of the legal moves
          knownMoves: [
            { uci: 'd7d6', score: { cp: 150 } },
            { uci: 'b8c6', score: { mate: -4 } },
            { uci: 'd8h4', score: { cp: -CHECKMATE_CP } },
            { uci: 'g8f6', score: { cp: -30 } },
          ],
        },
      ],
    });
  });

  it('should describe an opening deviation with my repertoire moves', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await seedRepertoire(db, [['e2e4', 'e7e5', 'f1b5']]);
    await createSqliteGameRepository(db).insert([reviewedDeviation()]);
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(session).toEqual({ streak: 0, puzzles: [deviationPuzzle(['g1f3', 'f1b5'])] });
  });

  it('should accept my enabled repertoire moves at an opening deviation, the expected one first', async () => {
    const db = await testDatabase();
    await connectMe(db);
    const repertoires = createSqliteRepertoireRepository(db);
    for (const id of ['white', 'other']) {
      await repertoires.insert(Repertoire.parse({ id, name: id, side: 'white', createdAt: NOW }));
    }
    await createSqliteRepertoireMoveRepository(db).insert([
      repertoireMove('move-0', ['e2e4', 'e7e5', 'f1b5']),
      repertoireMove('move-1', ['e2e4', 'e7e5', 'b1c3']),
      repertoireMove('move-2', ['e2e4', 'e7e5', 'd2d4'], { disabled: true }),
      repertoireMove('move-3', ['e2e4', 'e7e5', 'g1f3']),
      repertoireMove('move-4', ['e2e4']),
      repertoireMove('move-5', ['e2e4', 'e7e5', 'c2c3'], { repertoireId: 'other' }),
      repertoireMove('move-6', ['d2d4', 'd7d5', 'c2c4'], { repertoireId: 'other' }),
    ]);
    await createSqliteGameRepository(db).insert([
      reviewedDeviation({ id: 'lichess:white' }),
      aGame({
        id: 'lichess:other',
        playedAt: '2026-11-09T10:00:00.000Z',
        pgn: '1. d4 d5 2. Nf3 *',
        review: { repertoireId: 'other', kind: 'mistake', ply: 2, expectedUci: 'c2c4' },
      }),
    ]);
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(session.puzzles.map(({ game, repertoireUcis }) => [game.id, repertoireUcis])).toEqual([
      ['lichess:white', ['g1f3', 'f1b5', 'b1c3']],
      ['lichess:other', ['c2c4']],
    ]);
  });

  it('should give my repertoire moves only to opening positions', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await seedRepertoire(db, [['e2e4']]);
    await createSqliteGameRepository(db).insert([reviewedDeviation()]);
    // 1.e4 is a blunder
    await storeScores(db, [
      [START_EPD, 0],
      [epdAfter(['e2e4']), -300],
      [epdAfter(['e2e4', 'e7e5']), -300],
      [epdAfter(['e2e4', 'e7e5', 'f1c4']), -300],
    ]);
    await createSqliteTrainLineRepository(db, fixedClock(NOW)).save(aTrainLine({ moves: ['d2d4'] }));
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(session.puzzles.map(({ kind, repertoireUcis }) => [kind, repertoireUcis])).toEqual([
      ['blunder', []],
      ['opening', ['g1f3']],
    ]);
  });

  it('should ask my repertoire move at an opening deviation even if the position has an engine line', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await seedRepertoire(db);
    await createSqliteGameRepository(db).insert([reviewedDeviation()]);
    await createSqliteTrainLineRepository(db, fixedClock(NOW)).save(
      aTrainLine({ epd: epdAfter(['e2e4', 'e7e5']), moves: ['b1c3'] }),
    );
    const app = trainRouterWith(db);

    const session = await startSession(app);

    expect(session).toEqual({ streak: 0, puzzles: [deviationPuzzle(['g1f3'])] });
  });

  it('should skip an opening deviation whose repertoire move is gone', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await seedRepertoire(db);
    await createSqliteRepertoireMoveRepository(db).delete(['move-0']);
    await createSqliteGameRepository(db).insert([reviewedDeviation()]);
    const app = trainRouterWith(db);

    expect((await startSession(app)).puzzles).toEqual([]);
  });

  it('should not count an opening deviation whose repertoire move is gone', async () => {
    const db = await testDatabase();
    await connectMe(db);
    await seedRepertoire(db);
    await createSqliteRepertoireMoveRepository(db).delete(['move-0']);
    await createSqliteGameRepository(db).insert([reviewedDeviation()]);
    const app = trainRouterWith(db);

    const response = await app.request('/overview');

    expect(await response.json()).toEqual({
      totalGames: 1,
      analysedGames: 0,
      duePuzzles: 0,
      streak: 0,
      work: [START_EPD, epdAfter(['e2e4']), epdAfter(['e2e4', 'e7e5']), epdAfter(['e2e4', 'e7e5', 'f1c4'])].map(
        (epd) => ({ kind: 'position', epd }),
      ),
    });
  });

  it('should count the positions due by now', async () => {
    const db = await testDatabase();
    const [dueNow, dueLater] = await seedPositions(db, { blunder: 2 });
    const cards = createSqliteTrainCardRepository(db);
    await cards.save(aTrainCard({ epd: dueNow, dueAt: NOW }));
    await cards.save(aTrainCard({ epd: dueLater, dueAt: '2026-12-01T12:00:00.001Z' }));
    const app = trainRouterWith(db);

    const response = await app.request('/overview');

    expect(await response.json()).toEqual({ totalGames: 2, analysedGames: 2, duePuzzles: 1, streak: 0, work: [] });
  });

  it('should schedule a solved position three days later', async () => {
    const db = await testDatabase();
    const app = trainRouterWith(db);

    const response = await postAnswer(app, { puzzleId: START_EPD, grade: 'good' });

    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 200,
      body: { streak: 1, dueAt: '2026-12-04T12:00:00.000Z' },
    });
    expect((await createSqliteTrainCardRepository(db).find(START_EPD))?.dueAt).toEqual('2026-12-04T12:00:00.000Z');
  });

  it('should schedule a failed position for the next day', async () => {
    const db = await testDatabase();
    const app = trainRouterWith(db);

    const response = await postAnswer(app, { puzzleId: START_EPD, grade: 'mistake' });

    expect(await response.json()).toEqual({ streak: 0, dueAt: '2026-12-02T12:00:00.000Z' });
  });

  it('should schedule an inaccurate position for the next day', async () => {
    const db = await testDatabase();
    const app = trainRouterWith(db);

    const response = await postAnswer(app, { puzzleId: START_EPD, grade: 'inaccuracy' });

    expect(await response.json()).toEqual({ streak: 0, dueAt: '2026-12-02T12:00:00.000Z' });
  });

  it('should report the streak of consecutive solved answers', async () => {
    const db = await testDatabase();
    const app = trainRouterWith(db);
    for (const grade of ['good', 'mistake', 'best']) await postAnswer(app, { puzzleId: START_EPD, grade });

    const response = await postAnswer(app, { puzzleId: START_EPD, grade: 'good' });

    const overview = (await (await app.request('/overview')).json()) as { streak: number };
    const session = await startSession(app);
    expect([((await response.json()) as { streak: number }).streak, overview.streak, session.streak]).toEqual([
      2, 2, 2,
    ]);
  });

  it('should fail to answer with an unknown grade', async () => {
    const app = trainRouterWith(await openDatabaseUnmigrated());

    const response = await postAnswer(app, { puzzleId: START_EPD, grade: 'brilliant' });

    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 400,
      body: { error: 'Invalid request: Invalid option: expected one of "best"|"good"|"inaccuracy"|"mistake"' },
    });
  });

  it('should fail to answer for an illegal position', async () => {
    const db = await testDatabase();
    const app = trainRouterWith(db);

    const response = await postAnswer(app, { puzzleId: NO_KINGS, grade: 'good' });

    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 400,
      body: { error: 'Illegal position' },
    });
    expect(await createSqliteTrainCardRepository(db).list()).toEqual([]);
  });
});

function postAnswer(app: ReturnType<typeof trainRouterWith>, body: unknown) {
  return app.request('/answers', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** The session puzzle of `reviewedDeviation()`. */
function deviationPuzzle(repertoireUcis: readonly string[]) {
  return {
    id: epdAfter(['e2e4', 'e7e5']),
    kind: 'opening',
    game: {
      id: 'lichess:game0001',
      source: 'lichess',
      url: 'https://lichess.org/game0001',
      playedAt: '2026-11-10T10:00:00.000Z',
      timeClass: 'rapid',
      opponentName: 'rival',
    },
    mySide: 'white',
    line: ['e2e4', 'e7e5'],
    playedUci: 'f1c4',
    playedSan: 'Bc4',
    solution: ['g1f3'],
    bestScores: [],
    repertoireUcis,
    knownMoves: [],
  };
}

/** 2.Bc4 reviewed as a mistake against the repertoire's 2.Nf3 */
function reviewedDeviation(overrides: Parameters<typeof aGame>[0] = {}) {
  return aGame({
    pgn: '1. e4 e5 2. Bc4 *',
    review: { repertoireId: 'white', kind: 'mistake', ply: 2, expectedUci: 'g1f3' },
    ...overrides,
  });
}

async function startSession(app: ReturnType<typeof trainRouterWith>): Promise<TrainSession> {
  const response = await app.request('/sessions', { method: 'POST' });
  return TrainSession.parse(await response.json());
}

function countKinds({ puzzles }: TrainSession) {
  return puzzles.reduce<Record<string, number>>(
    (counts, { kind }) => ({ ...counts, [kind]: (counts[kind] ?? 0) + 1 }),
    {},
  );
}

/** The repertoire playing 2.Nf3 after 1.e4 e5 (and 2.Nf3, 3.d3… after nothing else). */
async function seedRepertoire(db: Database, extra: readonly string[][] = []): Promise<void> {
  await createSqliteRepertoireRepository(db).insert(
    Repertoire.parse({ id: 'white', name: 'White', side: 'white', createdAt: NOW }),
  );
  const lines = [['e2e4', 'e7e5', 'g1f3'], ...extra];
  await createSqliteRepertoireMoveRepository(db).insert(
    lines.map((line, index) => repertoireMove(`move-${index}`, line)),
  );
}

/** My enabled move of the white repertoire ending `line`; override any field. */
function repertoireMove(id: string, line: readonly string[], overrides: Partial<z.input<typeof RepertoireMove>> = {}) {
  const move = (playLine(line as Uci[]) ?? []).at(-1);
  return RepertoireMove.parse({
    id,
    repertoireId: 'white',
    epd: move?.epdBefore,
    uci: move?.uci,
    san: move?.san,
    epdAfter: move?.epdAfter,
    mine: true,
    source: 'manual',
    disabled: false,
    createdAt: NOW,
    ...overrides,
  });
}

/**
 * Stores analysed games holding `counts` distinct training positions of each kind, oldest first: returns their EPDs
 * in that order. Every game opens with its own two pawn moves so no two positions coincide.
 */
async function seedPositions(db: Database, counts: Partial<Record<TrainPuzzleKind, number>>): Promise<Epd[]> {
  await connectMe(db);
  await storeScores(db, [[START_EPD, 0]]);
  const openings = ['a', 'b', 'c', 'd', 'e'].flatMap((white) =>
    ['a', 'b', 'c', 'd', 'e'].map((black) => [`${white}2${white}3`, `${black}7${black}6`]),
  );
  const seeded = TrainPuzzleKind.options
    .flatMap((kind) => Array.from({ length: counts[kind] ?? 0 }, () => kind))
    .map((kind, index) => seededGame(kind, index, openings[index] ?? []));
  await seedRepertoire(
    db,
    seeded.flatMap(({ repertoireLine }) => (repertoireLine ? [repertoireLine] : [])),
  );
  await createSqliteGameRepository(db).insert(seeded.map(({ game }) => game));
  const lines = createSqliteTrainLineRepository(db, fixedClock(NOW));
  for (const { epd } of seeded) await lines.save(aTrainLine({ epd, moves: [legalUcis(epd)[0] ?? ''] }));
  return seeded.map(({ epd }) => epd);
}

/** A game whose only training position is of `kind`, scored by its annotations (pawns, White's view). */
function seededGame(kind: TrainPuzzleKind, index: number, opening: readonly string[]) {
  const shuffle = kind === 'ordinary' ? Array.from({ length: 4 }, () => ['g1f3', 'g8f6', 'f3g1', 'f6g8']).flat() : [];
  const before = [...opening, ...shuffle.slice(0, 14)] as Uci[];
  const epd = epdAfter(before);
  const [mine, other] = legalUcis(epd);
  const moves = playLine([...before, mine as Uci]) ?? [];
  const evals = {
    blunder: [0, 0, -3],
    'missed-chance': [0, 4, 0],
    ordinary: [],
    opening: [],
  }[kind] as number[];
  const game = aGame({
    id: `lichess:${index}`,
    playedAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
    pgn: annotatedPgn(moves, evals),
    review:
      kind === 'opening' ? { repertoireId: 'white', kind: 'mistake', ply: 2, expectedUci: other ?? '' } : undefined,
  });
  return { epd, game, repertoireLine: kind === 'opening' ? [...opening, other ?? ''] : undefined };
}

/** The moves with an `%eval` after each one: `pawns[ply]`, else 0. */
function annotatedPgn(moves: readonly PlayedMove[], pawns: readonly number[]): string {
  const annotated = moves.map(
    ({ san }, ply) => `${ply % 2 === 0 ? `${ply / 2 + 1}. ` : ''}${san} { [%eval ${pawns[ply] ?? 0}] }`,
  );
  return `${annotated.join(' ')} *`;
}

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

function trainRouterWith(db: Database, random: RandomSource = () => 0.99) {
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
    starter: createTrainSessionStarter({
      catalog,
      cards,
      logs,
      evaluations: createSqliteEvaluationRepository(db, clock),
      clock,
      random,
    }),
    lines: createTrainLineRecorder({ lines: createSqliteTrainLineRepository(db, clock) }),
    answerer: createTrainAnswerer({ cards, logs, clock }),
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
