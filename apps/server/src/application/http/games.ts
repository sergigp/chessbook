import { validator } from './validator';
import { matchError } from 'better-result';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { GameSourceName } from '@chessbook/domain/games/game-source';
import type { PlayerRatingsResponse } from '@chessbook/domain/games/player-ratings-response';
import type { PlayerRatings } from '../../domain/games/player-ratings';
import { RepertoireId } from '@chessbook/domain/repertoire/repertoire-id';
import type { NoUsernameConfigured, PlayerNotFound } from '../../domain/games/errors';
import type { RepertoireNotFound } from '../../domain/repertoire/errors';
import type { GamePerformanceReporter } from '../../domain/services/game-performance-reporter';
import type { GameRatingsDetector } from '../../domain/services/game-ratings-detector';
import type { GameLister } from '../../domain/services/game-lister';
import type { GameRepertoireImporter } from '../../domain/services/game-repertoire-importer';
import type { GameReviewer } from '../../domain/services/game-reviewer';
import type { GameSynchronizer } from '../../domain/services/game-synchronizer';
import type { GameAnalysisService, GameAnalysisView } from '../../domain/services/game-analysis-service';
import type { GameAnalysisResponse } from '@chessbook/domain/games/game-analysis-response';
import type { CoachExplanation } from '@chessbook/domain/games/coach-explanation';
import type { GameCoach } from '@chessbook/domain/games/game-coach';
import type { GameNotFound } from '../../domain/games/errors';
import { GameId } from '../../domain/games/game-id';
import { ChatQuestion } from '@chessbook/domain/games/chat-question';
import { CoachRequest } from '@chessbook/domain/games/coach-request';
import type { CoachFailure, CoachUnavailable } from '../../domain/coach/errors';
import type { GameChat } from '../../domain/services/game-chat';
import type { CoachExplanationView, GameCoachService, GameCoachView } from '../../domain/services/game-coach';

export interface GamesRouterDeps {
  readonly synchronizer: GameSynchronizer;
  readonly reviewer: GameReviewer;
  readonly lister: GameLister;
  readonly performance: GamePerformanceReporter;
  readonly ratings: GameRatingsDetector;
  readonly importer: GameRepertoireImporter;
  readonly analysis: GameAnalysisService;
  readonly coach: GameCoachService;
  readonly chat: GameChat;
}

const GameParam = z.object({ gameId: GameId });
const AnalysisRequestQuery = z.object({ force: z.enum(['true', 'false']).optional() });

const ReviewQuery = z.object({ kind: z.enum(['mistake', 'gap']).optional() });

const RatingsQuery = z.object({ source: GameSourceName });

const ImportRepertoireRequest = z.object({
  repertoireId: RepertoireId,
  source: z.enum(['chesscom', 'lichess', 'all']).default('all'),
  minGames: z.number().int().min(1).max(1000).default(3),
});

export function gamesRouter(deps: GamesRouterDeps) {
  return new Hono()
    .get('/', async (c) => c.json(await deps.lister.list(), 200))
    .post('/sync', async (c) => {
      const result = await deps.synchronizer.sync();
      if (result.isErr()) return syncFailure(c, result.error);
      return c.json(result.value, 200);
    })
    .get('/review', validator('query', ReviewQuery), async (c) =>
      c.json(await deps.reviewer.list(c.req.valid('query').kind), 200),
    )
    .get('/performance', async (c) => c.json(await deps.performance.report(), 200))
    .get('/ratings', validator('query', RatingsQuery), async (c) => {
      const result = await deps.ratings.detect(c.req.valid('query').source);
      if (result.isErr()) return ratingsFailure(c, result.error);
      return c.json(toPlayerRatingsResponse(result.value), 200);
    })
    .post('/import-repertoire', validator('json', ImportRepertoireRequest), async (c) => {
      const result = await deps.importer.import(c.req.valid('json'));
      if (result.isErr()) return importFailure(c, result.error);
      return c.json(result.value, 200);
    })
    .get('/:gameId/analysis', validator('param', GameParam), async (c) => {
      const result = await deps.analysis.read(c.req.valid('param').gameId);
      if (result.isErr()) return gameNotFound(c, result.error);
      return c.json(toGameAnalysisResponse(result.value), 200);
    })
    .post('/:gameId/analysis', validator('param', GameParam), validator('query', AnalysisRequestQuery), async (c) => {
      const result = await deps.analysis.request(c.req.valid('param').gameId, c.req.valid('query').force === 'true');
      if (result.isErr()) return gameNotFound(c, result.error);
      return c.json({ status: 'queued' as const }, 202);
    })
    .post('/:gameId/coach', validator('param', GameParam), validator('json', CoachRequest), async (c) => {
      const result = await deps.coach.request(c.req.valid('param').gameId, c.req.valid('json'));
      if (result.isErr()) return coachFailure(c, result.error);
      return c.json({ status: 'pending' as const }, 202);
    })
    .get('/:gameId/chat', validator('param', GameParam), async (c) => {
      const result = await deps.chat.messages(c.req.valid('param').gameId);
      if (result.isErr()) return gameNotFound(c, result.error);
      return c.json(result.value, 200);
    })
    .post('/:gameId/chat', validator('param', GameParam), validator('json', ChatQuestion), async (c) => {
      const result = await deps.chat.ask(c.req.valid('param').gameId, c.req.valid('json'));
      if (result.isErr()) return chatFailure(c, result.error);
      return c.json(result.value, 200);
    });
}

function toPlayerRatingsResponse({ bullet, blitz, rapid, classical }: PlayerRatings): PlayerRatingsResponse {
  return { bullet, blitz, rapid, classical };
}

function toGameAnalysisResponse({ status, result, coach }: GameAnalysisView): GameAnalysisResponse {
  return { status, result, coach: coach && toGameCoachResponse(coach) };
}

function toGameCoachResponse({ availability, status, summary, error, explanations }: GameCoachView): GameCoach {
  return {
    availability,
    status,
    ...(summary !== undefined && { summary }),
    ...(error !== undefined && { error }),
    explanations: explanations.map(toCoachExplanationResponse),
  };
}

function toCoachExplanationResponse({ ply, status, text, error }: CoachExplanationView): CoachExplanation {
  return { ply, status, ...(text !== undefined && { text }), ...(error !== undefined && { error }) };
}

function syncFailure(c: Context, error: NoUsernameConfigured) {
  return matchError(error, { NoUsernameConfigured: ({ message }) => c.json({ error: message }, 422) });
}

function ratingsFailure(c: Context, error: NoUsernameConfigured | PlayerNotFound) {
  return matchError(error, {
    NoUsernameConfigured: ({ message }) => c.json({ error: message }, 422),
    PlayerNotFound: ({ message }) => c.json({ error: message }, 404),
  });
}

function gameNotFound(c: Context, error: GameNotFound) {
  return matchError(error, { GameNotFound: ({ message }) => c.json({ error: message }, 404) });
}

function coachFailure(c: Context, error: GameNotFound | CoachUnavailable) {
  return matchError(error, {
    GameNotFound: ({ message }) => c.json({ error: message }, 404),
    CoachUnavailable: ({ message, availability }) => c.json({ error: message, coach: availability }, 503),
  });
}

function chatFailure(c: Context, error: GameNotFound | CoachUnavailable | CoachFailure) {
  const unavailable = ({ message }: { readonly message: string }) => c.json({ error: message }, 503);
  return matchError(error, {
    GameNotFound: ({ message }) => c.json({ error: message }, 404),
    CoachUnavailable: unavailable,
    CoachMissing: unavailable,
    CoachSignedOut: unavailable,
    CoachLimitReached: unavailable,
    CoachTimeout: unavailable,
    CoachFailed: ({ message }) => c.json({ error: message }, 502),
  });
}

function importFailure(c: Context, error: RepertoireNotFound) {
  return matchError(error, { RepertoireNotFound: ({ message }) => c.json({ error: message }, 404) });
}
