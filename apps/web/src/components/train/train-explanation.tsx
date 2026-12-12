import type { Uci } from '@chessbook/domain/chess/uci';
import type { MistakeExplanation } from '../../hooks/use-mistake-explanation';
import { Button } from '../ui/button';
import styles from './train.module.css';

export interface TrainExplanationProps {
  readonly explanation: MistakeExplanation;
  readonly onShowOnBoard: (moves: readonly Uci[]) => void;
}

/** Why a failed move was wrong: scores, reason and the engine's refutation. */
export function TrainExplanation({ explanation, onShowOnBoard }: TrainExplanationProps) {
  const { scores, searching, reason, refutationMoves, refutationText } = explanation;
  return (
    <div className={styles.explanation}>
      <p>{scores}</p>
      {reason && <p className={styles.reason}>{reason}</p>}
      {searching && <p>Analysing your move…</p>}
      {refutationMoves && (
        <>
          <p>Refutation: {refutationText}</p>
          <Button onClick={() => onShowOnBoard(refutationMoves)}>Show on board</Button>
        </>
      )}
    </div>
  );
}
