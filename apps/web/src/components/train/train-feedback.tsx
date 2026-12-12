import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';
import { positionAfter } from '../../hooks/use-train-puzzle';
import { bestMoveLabel, gradeLabel } from '../../lib/train-copy';
import { positionGrade } from '../../lib/train-grade';
import type { TrainState } from '../../lib/train-reducer';
import styles from './train.module.css';

export interface TrainFeedbackProps {
  readonly puzzle: TrainPuzzle;
  readonly state: TrainState;
}

/** The grade of a finished position and the move to find. */
export function TrainFeedback({ puzzle, state }: TrainFeedbackProps) {
  const grade = positionGrade(state.stepGrades);
  // the best move of the step the position ended on
  const step = {
    ...puzzle,
    id: positionAfter(puzzle.id, state.moves.slice(0, -1)),
    solution: puzzle.solution.slice(2 * state.step),
  };
  return (
    <div className={styles.feedback}>
      <p className={styles.grade} data-grade={grade}>
        {gradeLabel(grade)}
      </p>
      <p>{bestMoveLabel(step)}</p>
    </div>
  );
}
