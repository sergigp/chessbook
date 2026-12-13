import { z } from 'zod';
import type { Side } from '@chessbook/domain/chess/side';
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
  return {};
}

export function filterGames(games: readonly GameListItem[], filter: GameFilter): GameListItem[] {
  return [...games];
}

export function countGames(games: readonly GameListItem[]): GameCounts {
  return { all: 0, mistake: 0, gap: 0 };
}
