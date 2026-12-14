import { createApp, type AppDeps } from './application/http/app';
import type { PositionsRouterDeps } from './application/http/positions';
import { createCommonMoveFinder } from './domain/services/common-move-finder';
import { createAutofiller } from './domain/services/autofiller';
import { createCoverageCalculator } from './domain/services/coverage-calculator';
import { createEvaluationFinder } from './domain/services/evaluation-finder';
import { createEvaluationRecorder } from './domain/services/evaluation-recorder';
import { createGamePerformanceReporter } from './domain/services/game-performance-reporter';
import { createGameRatingsDetector } from './domain/services/game-ratings-detector';
import { createGameRepertoireImporter } from './domain/services/game-repertoire-importer';
import { createGameLister } from './domain/services/game-lister';
import { createGameReviewer } from './domain/services/game-reviewer';
import { createGameSynchronizer } from './domain/services/game-synchronizer';
import { createGameAnalyser } from './domain/services/game-analyser';
import { createGameAnalysisService } from './domain/services/game-analysis-service';
import { createGameCoach } from './domain/services/game-coach';
import { createGameChat } from './domain/services/game-chat';
import { createBackgroundWorker, type BackgroundWorker } from './application/tasks/background-worker';
import { createSyncScheduler, type SyncScheduler } from './application/tasks/sync-scheduler';
import type { CoachModel } from './infrastructure/repositories/claude-cli-coach-model';
import { createSqliteCoachTextRepository } from './infrastructure/repositories/sqlite-coach-text-repository';
import { createSqliteGameChatRepository } from './infrastructure/repositories/sqlite-game-chat-repository';
import type { AnalysisEngine } from './infrastructure/repositories/uci-analysis-engine';
import { createSqliteGameAnalysisRepository } from './infrastructure/repositories/sqlite-game-analysis-repository';
import { createModelGameFinder } from './domain/services/model-game-finder';
import { createMoveEditor } from './domain/services/move-editor';
import { createPgnExporter } from './domain/services/pgn-exporter';
import { createPgnImporter } from './domain/services/pgn-importer';
import { createPlanFinder } from './domain/services/plan-finder';
import { createPositionReporter } from './domain/services/position-reporter';
import { createPracticeAnswerer } from './domain/services/practice-answerer';
import { createPracticeHinter } from './domain/services/practice-hinter';
import { createPracticeOverviewReader } from './domain/services/practice-overview-reader';
import { createPracticeResetter } from './domain/services/practice-resetter';
import { createPracticeScopeLoader } from './domain/services/practice-scope-loader';
import { createPracticeSessionReader } from './domain/services/practice-session-reader';
import { createPracticeSessionStarter } from './domain/services/practice-session-starter';
import { createRepertoireManager } from './domain/services/repertoire-manager';
import { createRepertoireOverviewer } from './domain/services/repertoire-overviewer';
import { createSettingsManager } from './domain/services/settings-manager';
import { createTrainAnswerer } from './domain/services/train-answerer';
import { createTrainCatalogLoader } from './domain/services/train-catalog-loader';
import { createTrainLineRecorder } from './domain/services/train-line-recorder';
import { createTrainOverviewReader } from './domain/services/train-overview-reader';
import { createTrainSessionStarter } from './domain/services/train-session-starter';
import { createTreeBuilder } from './domain/services/tree-builder';
import { createTrimmer } from './domain/services/trimmer';
import type { GameSource } from './infrastructure/repositories/game-source';
import type { StudyClient } from './infrastructure/repositories/lichess-study-client';
import type { Evaluator } from './domain/services/evaluator';
import { createInMemoryRemovedMoveStash } from './infrastructure/repositories/in-memory-removed-move-stash';
import type { ExplorerClient } from './infrastructure/repositories/lichess-explorer-client';
import { createSqliteCoverageCacheRepository } from './infrastructure/repositories/sqlite-coverage-cache-repository';
import { createSqliteDailyActivityRepository } from './infrastructure/repositories/sqlite-daily-activity-repository';
import { createSqliteGameRepository } from './infrastructure/repositories/sqlite-game-repository';
import { createSqliteNoteRepository } from './infrastructure/repositories/sqlite-note-repository';
import { createSqlitePracticeSessionRepository } from './infrastructure/repositories/sqlite-practice-session-repository';
import { createSqliteRepertoireMoveRepository } from './infrastructure/repositories/sqlite-repertoire-move-repository';
import { createSqliteRepertoireRepository } from './infrastructure/repositories/sqlite-repertoire-repository';
import { createSqliteReviewLogRepository } from './infrastructure/repositories/sqlite-review-log-repository';
import { createSqliteSettingsRepository } from './infrastructure/repositories/sqlite-settings-repository';
import { createSqliteEvaluationRepository } from './infrastructure/repositories/sqlite-evaluation-repository';
import { createSqliteTrainAnswerLogRepository } from './infrastructure/repositories/sqlite-train-answer-log-repository';
import { createSqliteTrainCardRepository } from './infrastructure/repositories/sqlite-train-card-repository';
import { createSqliteTrainLineRepository } from './infrastructure/repositories/sqlite-train-line-repository';
import { createSqliteSrsCardRepository } from './infrastructure/repositories/sqlite-srs-card-repository';
import type { OpeningBook } from './infrastructure/repositories/tsv-opening-book';
import { createTimerBudget } from './infrastructure/shared/time-budget';
import type { Clock } from './infrastructure/shared/clock';
import type { Database } from './infrastructure/shared/database';
import type { IdGenerator } from './infrastructure/shared/id-generator';
import { createSqliteTransactor } from './infrastructure/shared/transactor';

/** What the app is wired over: the database plus every port backed by something outside it. */
export interface AppAdapters {
  readonly db: Database;
  readonly explorer: ExplorerClient;
  readonly evaluator: Evaluator;
  readonly openingBook: OpeningBook;
  readonly studies: StudyClient;
  readonly gameSources: readonly GameSource[];
  readonly clock: Clock;
  readonly ids: IdGenerator;
  /** practice shuffling */
  readonly random: () => number;
  /** server-side engine for game analysis */
  readonly engine: AnalysisEngine;
  /** the AI coach (Claude CLI) */
  readonly coach: CoachModel;
  /** depth of the game analysis sweep */
  readonly analysisDepth: number;
  /** whether the background worker runs by itself (production) or only when a test asks */
  readonly autoRun: boolean;
  readonly log: (message: string) => void;
}

export interface ComposedApp {
  readonly app: ReturnType<typeof createApp>;
  /** the services behind the routes, for startup tasks (seeding defaults) */
  readonly services: AppDeps;
  /** background analysis (and coaching) of games */
  readonly worker: BackgroundWorker;
  /** periodic game sync; started by the production server */
  readonly scheduler: SyncScheduler;
}

/**
 * Wires the SQLite repositories and every domain service over the given adapters into the HTTP app. Shared by the
 * production server (`buildServer`) and the test app (`createTestApp`) so their wiring cannot drift.
 */
export function composeApp(adapters: AppAdapters): ComposedApp {
  const { db, explorer, evaluator, openingBook, studies, gameSources, clock, ids, random, engine } = adapters;
  const settingsRepository = createSqliteSettingsRepository(db);
  const repertoireRepository = createSqliteRepertoireRepository(db);
  const repertoireMoveRepository = createSqliteRepertoireMoveRepository(db);
  const noteRepository = createSqliteNoteRepository(db);
  const srsCardRepository = createSqliteSrsCardRepository(db);
  const gameRepository = createSqliteGameRepository(db);
  const analysisRepository = createSqliteGameAnalysisRepository(db);
  const workerRef: { worker?: BackgroundWorker } = {};
  const coach = createGameCoach({
    games: gameRepository,
    analyses: analysisRepository,
    texts: createSqliteCoachTextRepository(db),
    model: adapters.coach,
    settings: settingsRepository,
    openingBook,
    clock,
    kick: () => workerRef.worker?.kick(),
  });
  const analysis = createGameAnalysisService({
    games: gameRepository,
    analyses: analysisRepository,
    analyser: createGameAnalyser({
      games: gameRepository,
      analyses: analysisRepository,
      evaluations: createSqliteEvaluationRepository(db, clock),
      engine,
      settings: settingsRepository,
      clock,
      depth: adapters.analysisDepth,
    }),
    coach,
    settings: settingsRepository,
    clock,
    engineKind: engine.kind,
    kick: () => workerRef.worker?.kick(),
    currentJob: () => workerRef.worker?.current(),
  });
  const worker = createBackgroundWorker({
    sources: [analysis.jobs, coach.jobs],
    log: adapters.log,
    autoRun: adapters.autoRun,
  });
  workerRef.worker = worker;

  const gameReviewer = createGameReviewer({
    games: gameRepository,
    repertoires: repertoireRepository,
    repertoireMoves: repertoireMoveRepository,
    transactor: createSqliteTransactor(db),
    settings: settingsRepository,
    explorer,
    openingBook,
    clock,
  });
  const coverage = createCoverageCalculator({
    repertoires: repertoireRepository,
    moves: repertoireMoveRepository,
    settings: settingsRepository,
    cache: createSqliteCoverageCacheRepository(db),
    explorer,
    openings: openingBook,
    evaluator,
    clock,
  });
  const practiceSessions = createSqlitePracticeSessionRepository(db);
  const practiceActivity = createSqliteDailyActivityRepository(db);
  const scopes = createPracticeScopeLoader({
    repertoires: repertoireRepository,
    moves: repertoireMoveRepository,
    cards: srsCardRepository,
    settings: settingsRepository,
    explorer,
  });
  const networkBudget = createTimerBudget();
  const positions: PositionsRouterDeps = {
    reporter: createPositionReporter({
      repertoires: repertoireRepository,
      moves: repertoireMoveRepository,
      notes: noteRepository,
      settings: settingsRepository,
      explorer,
      evaluator,
      openings: openingBook,
      budget: networkBudget,
      incidence: async (repertoire, epd) => (await coverage.analyse(repertoire)).analysis.positions[epd]?.incidence,
    }),
    evaluations: createEvaluationFinder(evaluator),
    evaluationRecorder: createEvaluationRecorder(createSqliteEvaluationRepository(db, clock)),
    plans: createPlanFinder({ explorer, budget: networkBudget }),
    modelGames: createModelGameFinder({ explorer, budget: networkBudget }),
    commonMoves: createCommonMoveFinder({ explorer, settings: settingsRepository, budget: networkBudget }),
  };

  const trainCatalog = createTrainCatalogLoader({
    settings: settingsRepository,
    games: gameRepository,
    evaluations: createSqliteEvaluationRepository(db, clock),
    lines: createSqliteTrainLineRepository(db, clock),
    repertoireMoves: repertoireMoveRepository,
  });
  const trainCards = createSqliteTrainCardRepository(db);
  const trainLogs = createSqliteTrainAnswerLogRepository(db);

  const services: AppDeps = {
    settings: createSettingsManager({ settings: settingsRepository, transactor: createSqliteTransactor(db) }),
    repertoires: {
      manager: createRepertoireManager({ repertoires: repertoireRepository, ids, clock }),
      coverage,
      overviewer: createRepertoireOverviewer({
        repertoires: repertoireRepository,
        cards: srsCardRepository,
        coverage,
        explorer,
        evaluator,
        openings: openingBook,
        clock,
      }),
      moveEditor: createMoveEditor({
        repertoires: repertoireRepository,
        moves: repertoireMoveRepository,
        notes: noteRepository,
        transactor: createSqliteTransactor(db),
        stash: createInMemoryRemovedMoveStash({ clock }),
        undoTokens: ids,
        ids,
        clock,
      }),
      autofiller: createAutofiller({
        repertoires: repertoireRepository,
        moves: repertoireMoveRepository,
        transactor: createSqliteTransactor(db),
        coverage,
        explorer,
        evaluator,
        ids,
        clock,
      }),
      trimmer: createTrimmer({ repertoires: repertoireRepository, transactor: createSqliteTransactor(db), coverage }),
      treeBuilder: createTreeBuilder({ repertoires: repertoireRepository, cards: srsCardRepository, coverage, clock }),
    },
    positions,
    practice: {
      starter: createPracticeSessionStarter({
        scopes,
        sessions: practiceSessions,
        activity: practiceActivity,
        settings: settingsRepository,
        openingBook,
        clock,
        ids,
        random,
      }),
      answerer: createPracticeAnswerer({
        scopes,
        sessions: practiceSessions,
        transactor: createSqliteTransactor(db),
        openingBook,
        clock,
        random,
      }),
      hinter: createPracticeHinter({ scopes, sessions: practiceSessions, notes: noteRepository, openingBook }),
      reader: createPracticeSessionReader({ sessions: practiceSessions, openingBook }),
      overview: createPracticeOverviewReader({
        scopes,
        activity: practiceActivity,
        settings: settingsRepository,
        clock,
      }),
      resetter: createPracticeResetter({
        cards: srsCardRepository,
        logs: createSqliteReviewLogRepository(db),
        sessions: practiceSessions,
      }),
    },
    imports: {
      importer: createPgnImporter({
        repertoires: repertoireRepository,
        transactor: createSqliteTransactor(db),
        studies,
        clock,
        ids,
      }),
      exporter: createPgnExporter({
        repertoires: repertoireRepository,
        moves: repertoireMoveRepository,
        notes: noteRepository,
      }),
    },
    games: {
      synchronizer: createGameSynchronizer({
        sources: gameSources,
        games: gameRepository,
        settings: settingsRepository,
        reviewer: gameReviewer,
        onGamesStored: () => worker.kick(),
      }),
      reviewer: gameReviewer,
      lister: createGameLister({
        games: gameRepository,
        settings: settingsRepository,
        openingBook,
        analyses: (games) => analysis.listSummaries(games),
      }),
      analysis,
      coach,
      chat: createGameChat({
        games: gameRepository,
        analyses: analysisRepository,
        chats: createSqliteGameChatRepository(db),
        model: adapters.coach,
        coach,
        engine,
        depth: adapters.analysisDepth,
        clock,
      }),
      performance: createGamePerformanceReporter(gameRepository, settingsRepository, openingBook),
      ratings: createGameRatingsDetector(gameSources, settingsRepository),
      importer: createGameRepertoireImporter({
        games: gameRepository,
        repertoires: repertoireRepository,
        repertoireMoves: repertoireMoveRepository,
        settings: settingsRepository,
        clock,
        ids,
      }),
    },
    train: {
      overview: createTrainOverviewReader({ catalog: trainCatalog, cards: trainCards, logs: trainLogs, clock }),
      starter: createTrainSessionStarter({
        catalog: trainCatalog,
        cards: trainCards,
        logs: trainLogs,
        evaluations: createSqliteEvaluationRepository(db, clock),
        clock,
        random,
      }),
      lines: createTrainLineRecorder({ lines: createSqliteTrainLineRepository(db, clock) }),
      answerer: createTrainAnswerer({ cards: trainCards, logs: trainLogs, clock }),
    },
  };
  const scheduler = createSyncScheduler({
    synchronizer: services.games.synchronizer,
    settings: services.settings,
    clock,
    log: adapters.log,
    kick: () => worker.kick(),
  });
  return { app: createApp(services), services, worker, scheduler };
}
