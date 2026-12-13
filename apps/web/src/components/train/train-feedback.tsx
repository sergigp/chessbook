import { useState } from 'react';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';
import type { MistakeExplanation } from '../../hooks/use-mistake-explanation';
import { positionAfter } from '../../lib/position-after';
import { gameSiteName } from '../../lib/game-labels';
import { siteAnalysisUrl } from '../../lib/site-analysis-url';
import { bestMoveLabel, gradeLabel, playedInGame } from '../../lib/train-copy';
import { Button } from '../ui/button';
import { positionGrade } from '../../lib/train-grade';
import type { TrainState } from '../../lib/train-reducer';
import { TrainExplanation } from './train-explanation';
import styles from './train.module.css';

export interface TrainFeedbackProps {
  readonly puzzle: TrainPuzzle;
  readonly state: TrainState;
  readonly explanation: MistakeExplanation | undefined;
  readonly onShowOnBoard: (moves: readonly Uci[]) => void;
  readonly onNext: () => void;
}

/** The grade of a finished position and the move to find. */
export function TrainFeedback({ puzzle, state, explanation, onShowOnBoard, onNext }: TrainFeedbackProps) {
  const [now] = useState(() => new Date());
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
      {explanation && <TrainExplanation explanation={explanation} onShowOnBoard={onShowOnBoard} />}
      <p>{playedInGame(puzzle, now)}</p>
      <a href={siteAnalysisUrl(puzzle.game.source, step.id, puzzle.mySide)} target="_blank" rel="noreferrer">
        Analyse on {gameSiteName(puzzle.game.source)}
      </a>
      <Button variant="primary" size="lg" onClick={onNext}>
        Next position
      </Button>
    </div>
  );
}
