import { composeApp, type ComposedApp } from '../../app-composition';
import {
  createSqliteEvaluationRepository,
  type EvaluationRepository,
} from '../repositories/sqlite-evaluation-repository';
import type { GameSource } from '../repositories/game-source';
import { fixedClock } from '../shared/clock';
import type { Database } from '../shared/database';
import { sequentialIds, type IdGenerator } from '../shared/id-generator';
import { testDatabase } from '../shared/test-database';
import { fakeEvaluator } from './fake-evaluator';
import { fakeExplorerClient } from './fake-explorer-client';
import { fakeGameSource } from './fake-game-source';
import { fakeOpeningBook } from './fake-opening-book';
import { fakeStudyClient } from './fake-study-client';

export const TEST_APP_NOW = '2026-12-01T12:00:00.000Z';

export interface TestAppOptions {
  readonly explorer?: ReturnType<typeof fakeExplorerClient>;
  readonly evaluator?: ReturnType<typeof fakeEvaluator>;
  readonly openingBook?: ReturnType<typeof fakeOpeningBook>;
  readonly studies?: ReturnType<typeof fakeStudyClient>;
  /** default: empty lichess + chesscom fake sources */
  readonly gameSources?: readonly GameSource[];
  /** default: fixed at `TEST_APP_NOW` */
  readonly clock?: ReturnType<typeof fixedClock>;
  /** default: id-1, id-2, … */
  readonly ids?: IdGenerator;
  /** practice shuffling; default always 0 */
  readonly random?: () => number;
}

export interface TestApp {
  readonly app: ComposedApp['app'];
  readonly db: Database;
  readonly explorer: ReturnType<typeof fakeExplorerClient>;
  readonly evaluator: ReturnType<typeof fakeEvaluator>;
  readonly openingBook: ReturnType<typeof fakeOpeningBook>;
  readonly studies: ReturnType<typeof fakeStudyClient>;
  readonly gameSources: readonly GameSource[];
  readonly clock: ReturnType<typeof fixedClock>;
}

/**
 * The whole HTTP app, wired by the same `composeApp` as the production server, over a fresh `testDatabase()` and the
 * hand-written fakes for every external service. For tests outside the server package (web screen tests) that need the real API; server
 * route tests keep building only the router they exercise. Every fake is overridable and returned for configuring.
 *
 * @example const { app, explorer } = await createTestApp(); explorer.setLichess(epd, position);
 */
export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const db = await testDatabase();
  const explorer = options.explorer ?? fakeExplorerClient();
  const evaluator = storingEvaluator(
    options.evaluator ?? fakeEvaluator(),
    createSqliteEvaluationRepository(db, fixedClock(TEST_APP_NOW)),
  );
  const openingBook = options.openingBook ?? fakeOpeningBook();
  const studies = options.studies ?? fakeStudyClient();
  const gameSources = options.gameSources ?? [fakeGameSource('lichess'), fakeGameSource('chesscom')];
  const clock = options.clock ?? fixedClock(TEST_APP_NOW);
  const ids = options.ids ?? sequentialIds();
  const random = options.random ?? (() => 0);

  const { app } = composeApp({ db, explorer, evaluator, openingBook, studies, gameSources, clock, ids, random });
  return { app, db, explorer, evaluator, openingBook, studies, gameSources, clock };
}

/**
 * A fake evaluator sharing `eval_cache` with the app, as the real one does: saved evaluations reach it, and the ones
 * recorded in it (never the `train` ones) are answered.
 */
function storingEvaluator(
  fake: ReturnType<typeof fakeEvaluator>,
  evaluations: EvaluationRepository,
): ReturnType<typeof fakeEvaluator> {
  return {
    ...fake,
    evaluate: async (epd, options) => {
      const stored = await evaluations.find(epd);
      return stored && stored.source !== 'train' ? stored : fake.evaluate(epd, options);
    },
    save: async (epd, evaluation) => {
      await fake.save(epd, evaluation);
      await evaluations.save(epd, evaluation);
    },
  };
}
