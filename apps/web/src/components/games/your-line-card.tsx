import { ENGINE_NAME } from '../../adapters/stockfish-engine';
import type { PracticeAttempt } from '../../hooks/use-practice-attempt';
import type { YourLineVerdict } from '../../lib/your-line';
import { Button } from '../ui/button';
import { EngineLines, type EngineLinesProps } from './engine-lines';
import styles from './games.module.css';

export interface YourLineCardProps extends EngineLinesProps {
  readonly title: string;
  readonly verdict: YourLineVerdict;
  readonly engineAvailable: boolean;
  /** the engine runs for this card only: say which */
  readonly engineDepth?: number | undefined;
  readonly practice: PracticeAttempt['status'];
  readonly onBack: () => void;
}

/** My move off the game: graded against the best and the game's, with the engine's lines. */
export function YourLineCard({
  title,
  verdict,
  engineAvailable,
  engineDepth,
  practice,
  onBack,
  ...lines
}: YourLineCardProps) {
  return (
    <section className={styles.yourLine} aria-label="Your line">
      <h3 className={styles.sectionTitle}>{title}</h3>
      {verdict.kind === 'graded' && <p>{verdict.text}</p>}
      {verdict.kind === 'checking' && <p className={styles.hint}>Checking your move…</p>}
      {!engineAvailable && <p className={styles.hint}>The engine can't run in this browser</p>}
      {engineAvailable && engineDepth !== undefined && (
        <p className={styles.hint}>
          Engine on for this line · {ENGINE_NAME} · depth {engineDepth}
        </p>
      )}
      {engineAvailable && <EngineLines {...lines} />}
      {practice === 'saved' && <p className={styles.hint}>Counted as practice</p>}
      {typeof practice === 'object' && (
        <p className={styles.chatError} role="alert">
          Couldn't save this practice: {practice.error}
        </p>
      )}
      <Button size="sm" onClick={onBack}>
        Back to game
      </Button>
    </section>
  );
}
