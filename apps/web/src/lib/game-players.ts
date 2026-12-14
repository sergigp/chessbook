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
  const username = game.source === 'lichess' ? usernames.lichessUsername : usernames.chesscomUsername;
  const mine = { name: username ?? 'You', rating: game.myRating, me: true };
  const theirs = { name: game.opponent, rating: game.opponentRating, me: false };
  return game.mySide === 'white' ? { white: mine, black: theirs } : { white: theirs, black: mine };
}
