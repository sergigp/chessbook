import type { Epd } from '@chessbook/domain/chess/epd';
import { Uci } from '@chessbook/domain/chess/uci';
import { ENGINE_NAME } from '../../adapters/stockfish-engine';
import type { StockfishState } from '../../hooks/use-stockfish';
import { formatFigurineLine } from '../../lib/engine-line';
import { formatScore, whiteShare } from '../../lib/engine-score';
import { Toggle } from '../ui/toggle';
import styles from './games.module.css';

export interface GameEnginePanelProps {
  readonly enabled: boolean;
  readonly onToggle: (enabled: boolean) => void;
  readonly engine: StockfishState;
  /** the position shown */
  readonly epd: Epd;
  /** plies played before it */
  readonly startPly: number;
  /** plays an engine line from the position shown */
  readonly onPlay: (moves: readonly Uci[]) => void;
}

/** The engine's switch and, while it is on, its depth and lines of the position shown. */
export function GameEnginePanel({ enabled, onToggle, engine, epd, startPly, onPlay }: GameEnginePanelProps) {
  return (
    <div className={styles.engine}>
      <Toggle checked={enabled} onChange={onToggle} label="Engine" />
      {enabled && !engine.available && <p className={styles.hint}>The engine can't run in this browser</p>}
      {enabled && engine.available && (
        <p className={styles.hint}>
          depth={engine.depth} | {ENGINE_NAME}
        </p>
      )}
      {enabled && engine.lines && (
        <ul className={styles.engineLines} aria-label="Engine lines">
          {engine.lines.map((line, rank) => (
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
      )}
    </div>
  );
}
