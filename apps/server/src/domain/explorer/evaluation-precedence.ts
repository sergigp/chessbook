import type { Evaluation } from '@chessbook/domain/explorer/evaluation';

/** Whether `incoming` is stored over `current`: a `train` one never replaces another source, any other source replaces a `train` one, else the deeper wins. */
export function replacesEvaluation(incoming: Evaluation, current: Evaluation | undefined): boolean {
  if (!current) return true;
  if (incoming.source === 'train' && current.source !== 'train') return false;
  if (current.source === 'train' && incoming.source !== 'train') return true;
  return current.depth < incoming.depth;
}
