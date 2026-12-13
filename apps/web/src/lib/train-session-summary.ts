import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';
import type { TrainPuzzleKind } from '@chessbook/domain/train/train-puzzle-kind';

const KINDS: readonly TrainPuzzleKind[] = ['blunder', 'missed-chance', 'ordinary', 'opening'];

export interface KindResult {
  readonly kind: TrainPuzzleKind;
  readonly solved: number;
  readonly total: number;
}

export interface TrainSessionSummary {
  readonly solved: number;
  readonly total: number;
  /** solved / total, 0..100 rounded */
  readonly accuracy: number;
  /** kinds present in the session, in the order blunder, missed-chance, ordinary, opening */
  readonly byKind: readonly KindResult[];
  readonly bestRun: number;
}

export function trainSessionSummary(puzzles: readonly TrainPuzzle[], results: readonly boolean[]): TrainSessionSummary {
  const total = puzzles.length;
  const solved = results.filter(Boolean).length;
  const byKind = KINDS.flatMap((kind) => kindResult(kind, puzzles, results));
  const accuracy = total === 0 ? 0 : Math.round((100 * solved) / total);
  return { solved, total, accuracy, byKind, bestRun: longestRun(results) };
}

/** Empty if the session has no position of this kind. */
function kindResult(kind: TrainPuzzleKind, puzzles: readonly TrainPuzzle[], results: readonly boolean[]): KindResult[] {
  const ofKind = puzzles.flatMap((puzzle, index) => (puzzle.kind === kind ? [results[index] === true] : []));
  return ofKind.length === 0 ? [] : [{ kind, solved: ofKind.filter(Boolean).length, total: ofKind.length }];
}

/** The most positions solved in a row. */
function longestRun(results: readonly boolean[]): number {
  return results.reduce(
    ({ run, best }, solved) => {
      const next = solved ? run + 1 : 0;
      return { run: next, best: Math.max(best, next) };
    },
    { run: 0, best: 0 },
  ).best;
}
