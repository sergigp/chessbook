import { existsSync } from 'node:fs';
import type { Hono } from 'hono';
import { composeApp } from './app-composition';
import { createRootApp } from './application/http/web-serving';
import { Username } from '@chessbook/domain/settings/username';
import type { SettingsManager } from './domain/services/settings-manager';
import { createChesscomGameSource } from './infrastructure/repositories/chesscom-game-source';
import { createLichessGameSource } from './infrastructure/repositories/lichess-game-source';
import { createLichessStudyClient } from './infrastructure/repositories/lichess-study-client';
import { createEvaluator } from './domain/services/evaluator';
import { createLichessCloudEvalClient } from './infrastructure/repositories/lichess-cloud-eval-client';
import { createSqliteEvaluationRepository } from './infrastructure/repositories/sqlite-evaluation-repository';
import { createLichessExplorerClient } from './infrastructure/repositories/lichess-explorer-client';
import { loadTsvOpeningBook } from './infrastructure/repositories/tsv-opening-book';
import { createUciLocalEngine } from './infrastructure/repositories/uci-local-engine';
import { createUciAnalysisEngine, engineCommand } from './infrastructure/repositories/uci-analysis-engine';
import { systemClock } from './infrastructure/shared/clock';
import { openDatabase } from './infrastructure/shared/database';
import { randomIds } from './infrastructure/shared/id-generator';
import { createRateLimiter } from './infrastructure/shared/rate-limiter';
import { createClaudeCliCoachModel } from './infrastructure/repositories/claude-cli-coach-model';
import type { ServerConfig } from './server-config';

/** Lichess explorer and cloud eval: one queue each, one request in flight per queue, at least this far apart. */
const LICHESS_SPACING_MS = 300;

export interface Server {
  /** Root app: the API plus, when built, the web app */
  readonly app: Hono;
  /** Stops the engine and closes the database. */
  close(): Promise<void>;
}

export interface ServerOptions {
  readonly warn?: ((message: string) => void) | undefined;
  /** run background analysis by itself (default true) */
  readonly autoRun?: boolean | undefined;
}

/**
 * Composition root: opens and migrates the database, builds the real external clients from `config`, wires the app
 * over them, seeds defaults and returns it, not yet listening.
 */
export async function buildServer(config: ServerConfig, options: ServerOptions = {}): Promise<Server> {
  const warn = options.warn ?? ((message: string) => console.warn(message));
  const { lichessToken: token, urls } = config;
  const db = await openDatabase(config.databasePath);
  const command = engineCommand(config.stockfishPath);
  // processes start on first use
  const engine = createUciAnalysisEngine({
    ...command,
    workers: config.engine.workers,
    threads: command.kind === 'native' ? config.engine.threads : undefined,
  });
  const { app, services, worker, scheduler } = composeApp({
    db,
    explorer: createLichessExplorerClient({
      db,
      rateLimiter: createRateLimiter(LICHESS_SPACING_MS),
      token,
      baseUrl: urls.lichessExplorer,
    }),
    evaluator: createEvaluator({
      evaluations: createSqliteEvaluationRepository(db, systemClock),
      cloud: createLichessCloudEvalClient({
        rateLimiter: createRateLimiter(LICHESS_SPACING_MS),
        token,
        baseUrl: urls.lichessApi,
      }),
      localEngine: config.stockfishPath ? createUciLocalEngine(engine) : undefined,
      clock: systemClock,
      log: warn,
    }),
    openingBook: await loadTsvOpeningBook(),
    studies: createLichessStudyClient({ token, baseUrl: urls.lichessApi }),
    gameSources: [
      createLichessGameSource({ token, baseUrl: urls.lichessApi }),
      createChesscomGameSource({ baseUrl: urls.chesscomApi }),
    ],
    clock: systemClock,
    ids: randomIds,
    random: Math.random,
    engine,
    coach: createClaudeCliCoachModel({ command: config.coach.claudePath, model: config.coach.model }),
    analysisDepth: config.engine.depth,
    autoRun: options.autoRun ?? true,
    log: warn,
  });
  await seedUsernames(services.settings, config, warn);
  await services.repertoires.manager.ensureDefaults();
  // Serves the built web app (pnpm build) so `pnpm start` is a single process on one port.
  const root = createRootApp(app, existsSync(config.webDistDir) ? config.webDistDir : undefined);
  // works through the analysis backlog left by earlier runs, and syncs new games every `autoSyncMinutes`
  worker.kick();
  if (options.autoRun ?? true) scheduler.start();
  return {
    app: root,
    close: async () => {
      scheduler.stop();
      await worker.stop();
      engine.close();
      await db.destroy();
    },
  };
}

async function seedUsernames(settings: SettingsManager, config: ServerConfig, warn: (message: string) => void) {
  await settings.seedUsernames({
    chesscomUsername: configuredUsername(config.chesscomUsername, 'CHESSCOM_USERNAME', warn),
    lichessUsername: configuredUsername(config.lichessUsername, 'LICHESS_USERNAME', warn),
  });
}

/** The configured username, parsed; an invalid one is ignored with a warning. */
function configuredUsername(
  value: string | undefined,
  envName: string,
  warn: (message: string) => void,
): Username | undefined {
  if (value === undefined || value === '') return undefined;
  const parsed = Username.safeParse(value);
  if (!parsed.success) warn(`ignoring ${envName}: not a valid username`);
  return parsed.data;
}
