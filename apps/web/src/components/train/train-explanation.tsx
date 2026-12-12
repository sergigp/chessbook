import type { Uci } from '@chessbook/domain/chess/uci';
import type { MistakeExplanation } from '../../hooks/use-mistake-explanation';

export interface TrainExplanationProps {
  readonly explanation: MistakeExplanation;
  readonly onShowOnBoard: (moves: readonly Uci[]) => void;
}

/** Why a failed move was wrong: scores, reason and the engine's refutation. */
export function TrainExplanation({ explanation, onShowOnBoard }: TrainExplanationProps) {
  return null;
}
