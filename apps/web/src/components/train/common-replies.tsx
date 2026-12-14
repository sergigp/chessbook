import type { Uci } from '@chessbook/domain/chess/uci';
import { useCommonMoves } from '../../queries/positions';
import { PanelSection } from '../ui/panel-section';
import { WdlBar } from '../ui/wdl-bar';
import styles from './train.module.css';

const SHOWN = 5;

export interface CommonRepliesProps {
  /** moves from the start position to the one shown */
  readonly line: readonly Uci[];
  readonly onPlay: (uci: Uci) => void;
}

/** The moves most played in my rating band at the shown position; nothing if there are no games. */
export function CommonReplies({ line, onPlay }: CommonRepliesProps) {
  const { data, isLoading } = useCommonMoves(line);
  const moves = data?.moves.slice(0, SHOWN) ?? [];
  const loading = isLoading || (data?.pending === true && moves.length === 0);
  if (!loading && moves.length === 0) return null;
  return (
    <PanelSection title="Common replies">
      {loading ? (
        <p className={styles.counts}>Looking up common replies…</p>
      ) : (
        <ul className={styles.lines} aria-label="Common replies">
          {moves.map((move) => (
            <li key={move.uci}>
              <button type="button" className={`${styles.line} ${styles.reply}`} onClick={() => onPlay(move.uci)}>
                <strong>{move.san}</strong>
                <span className={styles.counts}>{move.games.toLocaleString('en-US')}</span>
                <WdlBar results={move.results} size="sm" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </PanelSection>
  );
}
