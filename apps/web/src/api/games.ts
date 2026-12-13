import { AnalysisStatusResponse } from '@chessbook/domain/games/analysis-status-response';
import { GameAnalysisResponse } from '@chessbook/domain/games/game-analysis-response';
import { ChatMessage } from '@chessbook/domain/games/chat-message';
import type { ChatQuestion } from '@chessbook/domain/games/chat-question';
import type { CoachRequest } from '@chessbook/domain/games/coach-request';
import { AnalysisRequestResponse } from '@chessbook/domain/games/analysis-request-response';
import { ChatAnswerResponse } from '@chessbook/domain/games/chat-answer-response';
import { CoachRequestResponse } from '@chessbook/domain/games/coach-request-response';
import { GameListItem } from '@chessbook/domain/games/game-list-item';
import type { GameSourceName } from '@chessbook/domain/games/game-source';
import { PlayerRatingsResponse } from '@chessbook/domain/games/player-ratings-response';
import { SyncReport } from '@chessbook/domain/games/sync-report';
import { RepertoireDelta } from '@chessbook/domain/repertoire/repertoire-delta';
import type { RepertoireId } from '@chessbook/domain/repertoire/repertoire-id';
import { client, parsed } from './http';

const PlayerRatings = PlayerRatingsResponse;
export type PlayerRatings = PlayerRatingsResponse;

export type GamesSource = GameSourceName | 'all';

/** Pulls my recent games from the linked accounts. */
export function syncGames(): Promise<SyncReport> {
  return parsed(client.api.games.sync.$post(), SyncReport);
}

/** Every synced game, newest first. */
export function getGames(): Promise<GameListItem[]> {
  return parsed(client.api.games.$get(), GameListItem.array());
}

/** The game's engine analysis, or where it is in the queue. */
export function getGameAnalysis(gameId: string): Promise<GameAnalysisResponse> {
  return parsed(client.api.games[':gameId'].analysis.$get({ param: { gameId } }), GameAnalysisResponse);
}

/** Puts the game first in the analysis queue (`force`: redo a finished analysis). */
export function requestGameAnalysis(gameId: string, force = false): Promise<void> {
  return parsed(
    client.api.games[':gameId'].analysis.$post({ param: { gameId }, query: force ? { force: 'true' } : {} }),
    AnalysisRequestResponse,
  ).then(() => undefined);
}

/** Writes the coach summary (or the explanation of the move at `ply`) first; `force` writes a stored one again. */
export function requestCoach(gameId: string, request: CoachRequest): Promise<void> {
  return parsed(
    client.api.games[':gameId'].coach.$post({ param: { gameId }, json: request }),
    CoachRequestResponse,
  ).then(() => undefined);
}

/** The questions asked about the game and the coach's answers, oldest first. */
export function getChat(gameId: string): Promise<ChatMessage[]> {
  return parsed(client.api.games[':gameId'].chat.$get({ param: { gameId } }), ChatMessage.array());
}

/** Asks the coach about the position after `ply` plies. */
export function askCoach(gameId: string, question: ChatQuestion): Promise<ChatAnswerResponse> {
  return parsed(client.api.games[':gameId'].chat.$post({ param: { gameId }, json: question }), ChatAnswerResponse);
}

export function getAnalysisStatus(): Promise<AnalysisStatusResponse> {
  return parsed(client.api.analysis.status.$get(), AnalysisStatusResponse);
}

export function getPlayerRatings(source: GameSourceName): Promise<PlayerRatings> {
  return parsed(client.api.games.ratings.$get({ query: { source } }), PlayerRatings);
}

/** Adds the moves I played in at least `minGames` stored games to the repertoire. */
export function importRepertoireFromGames(
  repertoireId: RepertoireId,
  source: GamesSource,
  minGames: number,
): Promise<RepertoireDelta> {
  return parsed(
    client.api.games['import-repertoire'].$post({ json: { repertoireId, source, minGames } }),
    RepertoireDelta,
  );
}
