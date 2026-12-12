import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { answerTrainPuzzle, getTrainOverview, recordTrainLine, startTrainSession } from '../api/train';

export const trainKeys = {
  overview: () => ['train', 'overview'] as const,
};

/** Analysis progress and work, positions ready and streak. */
export function useTrainOverview({ enabled = true }: { readonly enabled?: boolean } = {}) {
  return useQuery({ queryKey: trainKeys.overview(), queryFn: getTrainOverview, retry: false, enabled });
}

export function useStartTrainSession() {
  return useMutation({ mutationFn: startTrainSession });
}

/** Sends the grade of a position: its due time, so the overview, changes. */
export function useAnswerTrainPuzzle() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: answerTrainPuzzle,
    onSuccess: () => client.invalidateQueries({ queryKey: trainKeys.overview() }),
  });
}

export function useRecordTrainLine() {
  return useMutation({ mutationFn: recordTrainLine });
}
