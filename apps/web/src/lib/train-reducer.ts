import { isSolved, type TrainGrade } from '@chessbook/domain/train/train-grade';
import type { Score } from '@chessbook/domain/chess/score';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';

export type TrainPhase = 'context' | 'awaiting' | 'checking' | 'replying' | 'finished';

export interface TrainState {
  readonly index: number;
  readonly phase: TrainPhase;
  /** which move of mine is asked, from 0 */
  readonly step: number;
  /** moves played from the puzzle position */
  readonly moves: readonly string[];
  readonly stepGrades: readonly TrainGrade[];
  /** score (White's view) each graded move of mine was graded with, parallel to stepGrades */
  readonly moveScores: readonly (Score | undefined)[];
  readonly solved: number;
  /** solved or not, per finished position, by index */
  readonly results: readonly boolean[];
}

export type TrainEvent =
  | { readonly type: 'contextShown' }
  | {
      readonly type: 'moved';
      readonly uci: string;
      readonly grade: TrainGrade | undefined;
      readonly score?: Score | undefined;
    }
  | { readonly type: 'checked'; readonly grade: TrainGrade; readonly score?: Score | undefined }
  | { readonly type: 'uncheckable' }
  | { readonly type: 'replied' }
  | { readonly type: 'next' };

export const initialTrainState: TrainState = {
  index: 0,
  phase: 'context',
  step: 0,
  moves: [],
  stepGrades: [],
  moveScores: [],
  solved: 0,
  results: [],
};

/** The state of a session over `puzzles`, one position at a time. */
export function trainReducer(puzzles: readonly TrainPuzzle[]): (state: TrainState, event: TrainEvent) => TrainState {
  return (state, event) => {
    const solution = puzzles[state.index]?.solution ?? [];
    switch (event.type) {
      case 'contextShown':
        return state.phase === 'context' ? { ...state, phase: 'awaiting' } : state;
      case 'moved': {
        if (state.phase !== 'awaiting') return state;
        const moved = { ...state, moves: [...state.moves, event.uci] };
        return event.grade ? graded(moved, event.grade, solution, event.score) : { ...moved, phase: 'checking' };
      }
      case 'checked':
        return state.phase === 'checking' ? graded(state, event.grade, solution, event.score) : state;
      case 'uncheckable':
        return state.phase === 'checking' ? { ...state, phase: 'awaiting', moves: state.moves.slice(0, -1) } : state;
      case 'replied': {
        const reply = solution[state.moves.length];
        if (state.phase !== 'replying' || !reply) return state;
        return { ...state, phase: 'awaiting', step: state.step + 1, moves: [...state.moves, reply] };
      }
      case 'next':
        return { ...initialTrainState, index: state.index + 1, solved: state.solved, results: state.results };
      default: {
        const never: never = event;
        return never;
      }
    }
  };
}

/** After grading my last move: the line goes on only after a best solution move with moves left. */
function graded(
  state: TrainState,
  grade: TrainGrade,
  solution: readonly string[],
  score: Score | undefined,
): TrainState {
  const stepGrades = [...state.stepGrades, grade];
  const moveScores = [...state.moveScores, score];
  const onLine = state.moves.at(-1) === solution[2 * state.step];
  if (grade === 'best' && onLine && solution.length > 2 * state.step + 1) {
    return { ...state, stepGrades, moveScores, phase: 'replying' };
  }
  const solved = stepGrades.every(isSolved);
  return {
    ...state,
    stepGrades,
    moveScores,
    phase: 'finished',
    solved: state.solved + (solved ? 1 : 0),
    results: [...state.results, solved],
  };
}
