import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { CoachExplanation } from '@chessbook/domain/games/coach-explanation';
import { alternativesLabel, criticalityNote, numberedLine } from '../../lib/analysis-labels';
import { coachExplanationView } from '../../lib/coach-view';
import type { KeyMoment, KeyMomentGroup } from '../../lib/key-moments';
import { Button } from '../ui/button';
import { CoachMarkdown } from './coach-markdown';
import { CoachMoveText, type CoachMoves } from './coach-move-text';
import styles from './games.module.css';

export interface KeyMomentsProps {
  readonly groups: readonly KeyMomentGroup[];
  /** ply of the open moment */
  readonly open: number | undefined;
  readonly onToggle: (flag: FlaggedMove) => void;
  readonly onTry: (flag: FlaggedMove) => void;
  /** steps through the refutation */
  readonly onShowRefutation: (flag: FlaggedMove) => void;
  /** the coach's explanations by ply */
  readonly explanations: ReadonlyMap<number, CoachExplanation>;
  /** omit both when the coach is unavailable */
  readonly onExplain?: ((flag: FlaggedMove) => void) | undefined;
  readonly onAsk?: ((flag: FlaggedMove) => void) | undefined;
  /** the numbered moves of the explanations */
  readonly moves: CoachMoves;
}

/** My flagged moves by severity, in game order within one; the open one is explained under it. */
export function KeyMoments({ groups, open, onToggle, ...actions }: KeyMomentsProps) {
  return (
    <section>
      <h3 className={styles.sectionTitle}>Key moments</h3>
      {groups.length === 0 ? (
        <p className={styles.hint}>No inaccuracies, mistakes or blunders. Well played!</p>
      ) : (
        <ul className={styles.mistakes} aria-label="Key moments">
          {groups.map((group) => (
            <li key={group.classification}>
              <h4 className={styles.groupTitle}>
                {group.title} ({group.moments.length})
              </h4>
              <ul className={styles.mistakes} aria-label={group.title}>
                {group.moments.map((moment) => (
                  <li key={moment.flag.ply}>
                    <button
                      type="button"
                      className={styles.mistakeRow}
                      aria-pressed={moment.flag.ply === open}
                      onClick={() => onToggle(moment.flag)}
                    >
                      <span className={styles.classification} data-classification={moment.flag.classification}>
                        {moment.glyph}
                      </span>
                      <strong>{moment.move}</strong>
                      <span>{moment.best}</span>
                      <span className={styles.momentEvals}>{moment.evals}</span>
                      {moment.clock && <span className={styles.hint}>{moment.clock}</span>}
                    </button>
                    {moment.flag.ply === open && <OpenMoment moment={moment} {...actions} />}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OpenMoment({
  moment: { flag, played },
  explanations,
  onExplain,
  onAsk,
  onTry,
  onShowRefutation,
  moves,
}: Omit<KeyMomentsProps, 'groups' | 'open' | 'onToggle'> & { readonly moment: KeyMoment }) {
  const view = coachExplanationView(explanations.get(flag.ply), onExplain !== undefined);
  return (
    <div className={styles.explanation} aria-label={`Why ${flag.san} is a ${flag.classification}`}>
      {view.text ? (
        <CoachMarkdown className={styles.markdown} text={view.text} moves={moves} />
      ) : (
        <FactsView flag={flag} moves={moves} />
      )}
      {view.writing && <p className={styles.hint}>Explaining…</p>}
      {view.failed && <p className={styles.hint}>{view.error}</p>}
      {view.explainable && (
        <Button size="sm" variant="ghost" onClick={() => onExplain?.(flag)}>
          Explain
        </Button>
      )}
      {played && <p className={styles.hint}>{played}</p>}
      <div className={styles.momentActions}>
        <Button size="sm" variant="primary" onClick={() => onTry(flag)}>
          Try {flag.bestSan} on the board
        </Button>
        {flag.facts.refutation.length > 0 && (
          <Button size="sm" onClick={() => onShowRefutation(flag)}>
            Show refutation
          </Button>
        )}
        {onAsk && (
          <Button size="sm" onClick={() => onAsk(flag)}>
            Ask the coach
          </Button>
        )}
      </div>
    </div>
  );
}

/** The engine's facts: proven reason, best line, close alternatives and the refutation. */
function FactsView({ flag, moves }: { readonly flag: FlaggedMove; readonly moves: CoachMoves }) {
  const { reason, bestLine, alternatives, criticality, refutation } = flag.facts;
  return (
    <>
      {reason && <p className={styles.reason}>{reason}</p>}
      <p>
        Best was {flag.bestSan}
        {criticalityNote(criticality)}: <CoachMoveText text={numberedLine(bestLine, flag.ply)} moves={moves} />
      </p>
      {alternatives.length > 0 && <p>Also good: {alternativesLabel(alternatives)}</p>}
      {refutation.length > 0 && (
        <p>
          Refutation: <CoachMoveText text={numberedLine(refutation, flag.ply + 1)} moves={moves} />
        </p>
      )}
    </>
  );
}
