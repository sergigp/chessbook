export type PipState = 'todo' | 'current' | 'solved' | 'failed';

export interface TrainSessionProgress {
  readonly pips: readonly PipState[];
  readonly done: number;
  readonly solved: number;
  readonly failed: number;
}

/** Pips and counts of a session of `total` positions at `current` (undefined once over). */
export function trainSessionProgress(
  total: number,
  results: readonly boolean[],
  current: number | undefined,
): TrainSessionProgress {
  const pips = Array.from({ length: total }, (_, index) => pipState(results[index], index === current));
  const solved = results.filter(Boolean).length;
  return { pips, done: results.length, solved, failed: results.length - solved };
}

function pipState(solved: boolean | undefined, current: boolean): PipState {
  if (solved !== undefined) return solved ? 'solved' : 'failed';
  return current ? 'current' : 'todo';
}
