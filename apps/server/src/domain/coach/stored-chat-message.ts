import type { ChatMessage } from '@chessbook/domain/games/chat-message';
import type { GameId } from '../games/game-id';

/** A message of a game's conversation with the coach, as stored. */
export interface StoredChatMessage extends ChatMessage {
  readonly gameId: GameId;
}
