import { pipLabel } from '../../lib/train-copy';
import type { TrainSessionProgress } from '../../lib/train-session-progress';
import styles from './train.module.css';

/** One pip per position of the session and the counts of the finished ones. */
export function SessionProgress({ progress }: { readonly progress: TrainSessionProgress }) {
  const { pips, done, solved, failed } = progress;
  return (
    <div className={styles.progress}>
      <ol className={styles.pips} aria-label="Session progress">
        {pips.map((state, index) => (
          <li
            key={index}
            className={styles.pip}
            data-state={state}
            aria-label={pipLabel(index, state)}
            aria-current={state === 'current' ? 'step' : undefined}
          />
        ))}
      </ol>
      <p className={styles.counts}>
        {done} done · {solved} solved · {failed} failed
      </p>
    </div>
  );
}
