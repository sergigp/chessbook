import type { Epd } from '@chessbook/domain/chess/epd';
import { Uci } from '@chessbook/domain/chess/uci';
import { ENGINE_NAME } from '../../adapters/stockfish-engine';
import type { StockfishState } from '../../hooks/use-stockfish';
import { formatFigurineLine } from '../../lib/engine-line';
import { formatScore, whiteShare, type EngineScore } from '../../lib/engine-score';
import { CLASSIFICATION_GLYPHS, classificationPhrase } from '../../lib/analysis-labels';
import type { MoveVerdict } from '../../lib/move-verdict';
import { Toggle } from '../ui/toggle';
import styles from './games.module.css';

export interface GameEnginePanelProps {
  readonly enabled: boolean;
  readonly onToggle: (enabled: boolean) => void;
  readonly engine: StockfishState;
  /** on the game move shown */
  readonly verdict?: MoveVerdict | undefined;
  /** the position shown */
  readonly epd: Epd;
  /** plies played before it */
  readonly startPly: number;
  /** plays an engine line from the position shown */
  readonly onPlay: (moves: readonly Uci[]) => void;
}

/** The engine's switch, the verdict on the game move shown and, while it is on, its depth and lines. */
export function GameEnginePanel({ enabled, onToggle, engine, verdict, epd, startPly, onPlay }: GameEnginePanelProps) {
  return (
    <div className={styles.engine}>
      <Toggle checked={enabled} onChange={onToggle} label="Engine" />
      {enabled && !engine.available && <p className={styles.hint}>The engine can't run in this browser</p>}
      {enabled && engine.available && (
        <p className={styles.hint}>
          depth={engine.depth} | {ENGINE_NAME}
        </p>
      )}
      {verdict && <Verdict verdict={verdict} />}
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
                <Score score={line} /> {formatFigurineLine(epd, line.pv, startPly)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Verdict({ verdict: { played, best } }: { readonly verdict: MoveVerdict }) {
  const glyph = CLASSIFICATION_GLYPHS[played.classification];
  return (
    <div className={styles.verdict} aria-label="Verdict">
      <p>
        <Score score={played.score} />
        <strong className={styles.classification} data-classification={played.classification}>
          {glyph && <span className={styles.verdictGlyph}>{glyph}</span>}
          {played.san} is {classificationPhrase(played.classification)}
        </strong>
      </p>
      {best && (
        <p>
          <Score score={best.score} />
          <strong>{best.san} is best</strong> {best.line}
        </p>
      )}
    </div>
  );
}

function Score({ score }: { readonly score: EngineScore }) {
  return (
    <strong className={styles.score} data-ahead={whiteShare(score) >= 0.5 ? 'white' : 'black'}>
      {formatScore(score)}
    </strong>
  );
}
