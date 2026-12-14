import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { GameAnalysisResponse } from '@chessbook/domain/games/game-analysis-response';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import type { GameView } from '../../lib/game-view';
import { offBookText } from '../../lib/off-book';
import { reviewCounts } from '../../lib/review-counts';
import { routes } from '../../routes';
import styles from './games.module.css';

export interface ReviewTabProps {
  readonly game: GameListItem;
  readonly view: GameView;
  readonly analysis: GameAnalysisResponse | undefined;
  /** a key moment is open: the off-book box gives way to it */
  readonly momentOpen: boolean;
  readonly summary: ReactNode;
  readonly yourLine: ReactNode;
  readonly keyMoments: ReactNode;
}

/** The game at a glance: my error counts, the coach's summary, where I left the book and the key moments. */
export function ReviewTab({ game, view, analysis, momentOpen, summary, yourLine, keyMoments }: ReviewTabProps) {
  const { repertoireId, practiceLine, buildLine } = view;
  const offBook = game.offBook && game.offBook.kind !== 'in-book';
  return (
    <div className={styles.details}>
      <AnalysisCounts game={game} analysis={analysis} />
      {summary}
      {offBook && !momentOpen && (
        <div className={styles.offBook}>
          <p>{offBookText(game)}</p>
          {repertoireId && practiceLine && (
            <Link className={styles.fixes} to={routes.practice(repertoireId, { all: true, line: practiceLine })}>
              Practice line
            </Link>
          )}
          {repertoireId && buildLine && (
            <Link className={styles.fixes} to={routes.build(repertoireId, buildLine)}>
              Build
            </Link>
          )}
        </div>
      )}
      {yourLine}
      {keyMoments}
    </div>
  );
}

function AnalysisCounts({ game, analysis }: Pick<ReviewTabProps, 'game' | 'analysis'>) {
  if (!analysis) return null;
  if (analysis.status === 'failed')
    return <p className={styles.hint}>The analysis of this game failed; it is retried later.</p>;
  if (analysis.status !== 'done' || !analysis.result) return <p className={styles.hint}>Analysing this game…</p>;
  return (
    <ul className={styles.counts} aria-label="My moves">
      {reviewCounts(analysis.result, game.mySide).map(({ label, classification }) => (
        <li key={classification} className={styles.classification} data-classification={classification}>
          {label}
        </li>
      ))}
    </ul>
  );
}
