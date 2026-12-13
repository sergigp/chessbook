import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { PositionScore } from '@chessbook/domain/games/position-score';
import type { CoachExplanation } from '@chessbook/domain/games/coach-explanation';
import { moveNumberLabel } from '@chessbook/domain/chess/move-number';
import { alternativesLabel, criticalityNote, flaggedLabel, numberedLine, pieceOfSan } from '../../lib/analysis-labels';
import { coachExplanationView } from '../../lib/coach-view';
import { CoachMarkdown } from './coach-markdown';
import { Button } from '../ui/button';
import styles from './games.module.css';

export interface MistakesListProps {
  readonly flagged: readonly FlaggedMove[];
  /** the analysis's position scores: before each move, then the final one */
  readonly positions: readonly PositionScore[];
  /** ply of the selected move */
  readonly selected: number | undefined;
  readonly onSelect: (flag: FlaggedMove) => void;
  /** steps through the refutation of the selected move */
  readonly onShowRefutation: (flag: FlaggedMove) => void;
  /** the coach's explanations by ply */
  readonly explanations?: ReadonlyMap<number, CoachExplanation>;
  /** asks the coach to explain a move; omit when the coach is unavailable */
  readonly onExplain?: ((flag: FlaggedMove) => void) | undefined;
}

/** My flagged moves in game order; the selected one is explained under it. */
export function MistakesList({
  flagged,
  positions,
  selected,
  onSelect,
  onShowRefutation,
  explanations,
  onExplain,
}: MistakesListProps) {
  if (flagged.length === 0) return <p className={styles.hint}>No inaccuracies, mistakes or blunders. Well played!</p>;
  return (
    <ul className={styles.mistakes} aria-label="Mistakes">
      {flagged.map((flag) => (
        <li key={flag.ply}>
          <button
            type="button"
            className={styles.mistakeRow}
            aria-pressed={flag.ply === selected}
            onClick={() => onSelect(flag)}
          >
            <span className={styles.piece}>{pieceOfSan(flag.san)}</span>
            <strong>
              {moveNumberLabel(flag.ply)} {flag.san}
            </strong>
            <span className={styles.classification} data-classification={flag.classification}>
              {flaggedLabel(flag, positions)}
            </span>
          </button>
          {flag.ply === selected && (
            <MistakeFactsView
              flag={flag}
              coach={explanations?.get(flag.ply)}
              onShowRefutation={() => onShowRefutation(flag)}
              onExplain={onExplain && (() => onExplain(flag))}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

function MistakeFactsView({
  flag,
  coach,
  onShowRefutation,
  onExplain,
}: {
  readonly flag: FlaggedMove;
  readonly coach: CoachExplanation | undefined;
  readonly onShowRefutation: () => void;
  readonly onExplain: (() => void) | undefined;
}) {
  const { refutation } = flag.facts;
  const view = coachExplanationView(coach, onExplain !== undefined);
  return (
    <div className={styles.explanation} aria-label={`Why ${flag.san} is a ${flag.classification}`}>
      {view.text ? <CoachMarkdown className={styles.markdown} text={view.text} /> : <FactsView flag={flag} />}
      {view.writing && <p className={styles.hint}>Explaining…</p>}
      {view.failed && <p className={styles.hint}>{view.error}</p>}
      {view.explainable && (
        <Button size="sm" variant="ghost" onClick={onExplain}>
          Explain
        </Button>
      )}
      {refutation.length > 0 && (
        <Button size="sm" onClick={onShowRefutation}>
          Show on board
        </Button>
      )}
    </div>
  );
}

/** The engine's facts: proven reason, best line, close alternatives and the refutation. */
function FactsView({ flag }: { readonly flag: FlaggedMove }) {
  const { reason, bestLine, alternatives, criticality, refutation } = flag.facts;
  return (
    <>
      {reason && <p className={styles.reason}>{reason}</p>}
      <p>
        Best was {flag.bestSan}
        {criticalityNote(criticality)}: {numberedLine(bestLine, flag.ply)}
      </p>
      {alternatives.length > 0 && <p>Also good: {alternativesLabel(alternatives)}</p>}
      {refutation.length > 0 && <p>Refutation: {numberedLine(refutation, flag.ply + 1)}</p>}
    </>
  );
}
