import type { Epd } from '@chessbook/domain/chess/epd';
import { Uci } from '@chessbook/domain/chess/uci';
import type { StockfishState } from '../../hooks/use-stockfish';
import { formatFigurineLine } from '../../lib/engine-line';
import { formatScore, whiteShare } from '../../lib/engine-score';
import styles from './games.module.css';

export interface EngineLinesProps {
  readonly lines: StockfishState['lines'];
  /** the position shown */
  readonly epd: Epd;
  /** plies played before it */
  readonly startPly: number;
  /** plays a line from the position shown */
  readonly onPlay: (moves: readonly Uci[]) => void;
}

/** The engine's best lines of the position shown, each playable. */
export function EngineLines({ lines, epd, startPly, onPlay }: EngineLinesProps) {
  if (!lines) return null;
  return (
    <ul className={styles.engineLines} aria-label="Engine lines">
      {lines.map((line, rank) => (
        // lines of two depths can share a first move while the engine deepens
        <li key={rank}>
          <button
            type="button"
            className={styles.engineLine}
            onClick={() => onPlay(line.pv.map((uci) => Uci.parse(uci)))}
          >
            <strong className={styles.score} data-ahead={whiteShare(line) >= 0.5 ? 'white' : 'black'}>
              {formatScore(line)}
            </strong>{' '}
            {formatFigurineLine(epd, line.pv, startPly)}
          </button>
        </li>
      ))}
    </ul>
  );
}
