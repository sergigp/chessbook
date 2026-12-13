import { z } from 'zod';
import { Side } from '@chessbook/domain/chess/side';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';

export const GameKindFilter = z.enum(['mistake', 'gap']);
export type GameKindFilter = z.infer<typeof GameKindFilter>;

export interface GameFilter {
  readonly kind?: GameKindFilter | undefined;
  readonly side?: Side | undefined;
}

export interface GameCounts {
  readonly all: number;
  readonly mistake: number;
  readonly gap: number;
}

/** `filter` and `side` query params; unknown values are ignored. */
export function parseGameFilter(params: URLSearchParams): GameFilter {
  return {
    kind: GameKindFilter.safeParse(params.get('filter')).data,
    side: Side.safeParse(params.get('side')).data,
  };
}

export function filterGames(games: readonly GameListItem[], { kind, side }: GameFilter): GameListItem[] {
  return games.filter(
    (game) => (kind === undefined || game.offBook?.kind === kind) && (side === undefined || game.mySide === side),
  );
}

export function countGames(games: readonly GameListItem[]): GameCounts {
  return {
    all: games.length,
    mistake: filterGames(games, { kind: 'mistake' }).length,
    gap: filterGames(games, { kind: 'gap' }).length,
  };
}
