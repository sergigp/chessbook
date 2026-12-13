import type { GameId } from '../games/game-id';

/** The Claude CLI conversation a game's chat continues. */
export interface ChatSession {
  readonly gameId: GameId;
  readonly sessionId: string;
}
