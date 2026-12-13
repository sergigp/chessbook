import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AnalysisStatus } from '@chessbook/domain/games/analysis-status';
import type { GameAnalysisResponse } from '@chessbook/domain/games/game-analysis-response';
import type { GameSourceName } from '@chessbook/domain/games/game-source';
import {
  askCoach,
  getAnalysisStatus,
  getChat,
  getGameAnalysis,
  getGames,
  getPlayerRatings,
  requestCoach,
  requestGameAnalysis,
  syncGames,
} from '../api/games';
import type { ChatQuestion } from '@chessbook/domain/games/chat-question';
import type { CoachRequest } from '@chessbook/domain/games/coach-request';
import { isCoachWriting } from '../lib/coach-view';
import { practiceKeys } from './practice';
import { trainKeys } from './train';

/** How often pending background work is checked. */
export const ANALYSIS_POLL_MS = 2000;

export const gameKeys = {
  list: () => ['games', 'list'] as const,
  analysis: (gameId: string) => ['games', 'analysis', gameId] as const,
  status: () => ['games', 'analysis-status'] as const,
  chat: (gameId: string) => ['games', 'chat', gameId] as const,
};

/** The game's conversation with the coach. */
export function useGameChat(gameId: string) {
  return useQuery({ queryKey: gameKeys.chat(gameId), queryFn: () => getChat(gameId) });
}

/** Asks the coach a question about a position of the game. */
export function useAskCoach(gameId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (question: ChatQuestion) => askCoach(gameId, question),
    onSettled: () => client.invalidateQueries({ queryKey: gameKeys.chat(gameId) }),
  });
}

/** The engine, the analysis queue and whether the AI coach can write. */
export function useAnalysisStatus() {
  return useQuery({ queryKey: gameKeys.status(), queryFn: getAnalysisStatus });
}

const pending = (status: AnalysisStatus | 'none' | undefined) => status === 'queued' || status === 'analysing';

/** Every synced game; refreshed while one of them is being analysed. */
export function useGames() {
  return useQuery({
    queryKey: gameKeys.list(),
    queryFn: getGames,
    refetchInterval: (query) =>
      query.state.data?.some((game) => pending(game.analysis?.status)) ? ANALYSIS_POLL_MS : false,
  });
}

/** One game's analysis and coach texts; refreshed while any of them is being written. */
export function useGameAnalysis(gameId: string) {
  return useQuery({
    queryKey: gameKeys.analysis(gameId),
    queryFn: () => getGameAnalysis(gameId),
    refetchInterval: (query) => (inProgress(query.state.data) ? ANALYSIS_POLL_MS : false),
  });
}

function inProgress(analysis: GameAnalysisResponse | undefined): boolean {
  if (!analysis) return false;
  if (pending(analysis.status)) return true;
  const coach = analysis.coach;
  return !!coach && (isCoachWriting(coach.status) || coach.explanations.some((text) => isCoachWriting(text.status)));
}

/** Asks the coach for the summary (or one move's explanation) first. */
export function useRequestCoach(gameId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: CoachRequest) => requestCoach(gameId, request),
    onSuccess: () => client.invalidateQueries({ queryKey: gameKeys.analysis(gameId) }),
  });
}

/** Puts the game first in the analysis queue. */
export function useRequestGameAnalysis(gameId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (force: boolean) => requestGameAnalysis(gameId, force),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: gameKeys.analysis(gameId) }),
        client.invalidateQueries({ queryKey: gameKeys.list() }),
      ]),
  });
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
