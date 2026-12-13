import { Button } from '../ui/button';
import styles from './games.module.css';

export interface GameMoveControlsProps {
  /** shown while a variation position is on the board */
  readonly onBackToGame?: (() => void) | undefined;
}

/** The buttons under the board. */
export function GameMoveControls({ onBackToGame }: GameMoveControlsProps) {
  return (
    <div className={styles.controls}>
      {onBackToGame && (
        <Button size="sm" onClick={onBackToGame}>
          Back to game
        </Button>
      )}
    </div>
  );
}
