import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { GameSourceName } from '@chessbook/domain/games/game-source';
import { getGames, getPlayerRatings, syncGames } from '../api/games';
import { practiceKeys } from './practice';
import { trainKeys } from './train';

export const gameKeys = {
  list: () => ['games', 'list'] as const,
};

export function useGames() {
  return useQuery({ queryKey: gameKeys.list(), queryFn: getGames });
}

/** Pulls my recent games: the game list and the due counts change. */
export function useSyncGames() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: syncGames,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: gameKeys.list() }),
        client.invalidateQueries({ queryKey: practiceKeys.overview() }),
        client.invalidateQueries({ queryKey: trainKeys.overview() }),
      ]),
  });
}

/** Reads my current ratings on a game site; stores nothing. */
export function useDetectRatings() {
  return useMutation({ mutationFn: (source: GameSourceName) => getPlayerRatings(source) });
}
