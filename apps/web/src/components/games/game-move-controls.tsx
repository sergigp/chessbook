import { targetPly } from '../../lib/navigation-key';
import { Button } from '../ui/button';
import { Icon, type IconName } from '../ui/icon';
import styles from './games.module.css';

export interface GameMoveControlsProps {
  /** where the board is on the path the buttons step through */
  readonly ply: number;
  readonly maxPly: number;
  readonly onNavigate: (ply: number) => void;
  /** shown while a variation position is on the board */
  readonly onBackToGame?: (() => void) | undefined;
}

const STEPS: readonly { readonly key: string; readonly label: string; readonly icon: IconName }[] = [
  { key: 'Home', label: 'First move', icon: 'chevron-first' },
  { key: 'ArrowLeft', label: 'Previous move', icon: 'chevron-left' },
  { key: 'ArrowRight', label: 'Next move', icon: 'chevron-right' },
  { key: 'End', label: 'Last move', icon: 'chevron-last' },
];

/** The buttons under the board: the ←/→/Home/End steps and the way back from a variation. */
export function GameMoveControls({ ply, maxPly, onNavigate, onBackToGame }: GameMoveControlsProps) {
  return (
    <div className={styles.controls}>
      {STEPS.map(({ key, label, icon }) => {
        const target = targetPly(key, ply, maxPly) ?? ply;
        return (
          <Button
            key={key}
            size="sm"
            aria-label={label}
            title={label}
            disabled={target === ply}
            onClick={() => onNavigate(target)}
          >
            <Icon name={icon} />
          </Button>
        );
      })}
      {onBackToGame && (
        <Button size="sm" onClick={onBackToGame}>
          Back to game
        </Button>
      )}
    </div>
  );
}
