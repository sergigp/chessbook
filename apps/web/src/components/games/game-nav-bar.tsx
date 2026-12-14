import type { Autoplay } from '../../hooks/use-autoplay';
import { targetPly } from '../../lib/navigation-key';
import { Button } from '../ui/button';
import { Icon, type IconName } from '../ui/icon';
import styles from './games.module.css';

export interface GameNavBarProps {
  /** where the board is on the path the buttons step through */
  readonly ply: number;
  readonly maxPly: number;
  readonly onNavigate: (ply: number) => void;
  readonly autoplay: Autoplay;
  readonly onFlip: () => void;
}

/** First, previous, play/pause, next, last and flip. */
export function GameNavBar({ ply, maxPly, onNavigate, autoplay, onFlip }: GameNavBarProps) {
  const step = (key: string, label: string, icon: IconName) => {
    const target = targetPly(key, ply, maxPly) ?? ply;
    return (
      <Button size="sm" aria-label={label} title={label} disabled={target === ply} onClick={() => onNavigate(target)}>
        <Icon name={icon} />
      </Button>
    );
  };
  const play = autoplay.playing ? 'Pause' : 'Play';
  return (
    <div className={styles.navBar}>
      {step('Home', 'First move', 'chevron-first')}
      {step('ArrowLeft', 'Previous move', 'chevron-left')}
      <Button
        size="sm"
        aria-label={play}
        title={play}
        disabled={!autoplay.playing && ply >= maxPly}
        onClick={autoplay.toggle}
      >
        <Icon name={autoplay.playing ? 'pause' : 'play'} />
      </Button>
      {step('ArrowRight', 'Next move', 'chevron-right')}
      {step('End', 'Last move', 'chevron-last')}
      <Button size="sm" aria-label="Flip board" title="Flip board" onClick={onFlip}>
        <Icon name="flip" />
      </Button>
    </div>
  );
}
