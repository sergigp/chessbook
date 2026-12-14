import type { Side } from '@chessbook/domain/chess/side';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import type { Settings } from '@chessbook/domain/settings/settings';

export interface GamePlayer {
  readonly name: string;
  readonly rating?: number | undefined;
  readonly me: boolean;
}

/** Both players by colour: the opponent, and me named by my username on the game's site, else `You`. */
export function gamePlayers(
  game: Pick<GameListItem, 'source' | 'mySide' | 'opponent' | 'opponentRating' | 'myRating'>,
  usernames: Pick<Settings, 'lichessUsername' | 'chesscomUsername'>,
): Record<Side, GamePlayer> {
  return { white: { name: '', me: false }, black: { name: '', me: false } };
}
