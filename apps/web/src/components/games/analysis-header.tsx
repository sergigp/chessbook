import type { Side } from '@chessbook/domain/chess/side';
import type { GameAnalysisResponse } from '@chessbook/domain/games/game-analysis-response';
import { countLabel, formatAccuracy } from '../../lib/analysis-labels';
import { Badge } from '../ui/badge';
import styles from './games.module.css';

/** My and my opponent's accuracy with my error counts, or where the analysis is. */
export function AnalysisHeader({
  analysis,
  mySide,
}: {
  readonly analysis: GameAnalysisResponse | undefined;
  readonly mySide: Side;
}) {
  if (!analysis) return null;
  if (analysis.status === 'failed')
    return <p className={styles.hint}>The analysis of this game failed; it is retried later.</p>;
  if (analysis.status !== 'done' || !analysis.result) return <p className={styles.hint}>Analysing this game…</p>;
  const { accuracy, counts } = analysis.result;
  const opponent = mySide === 'white' ? 'black' : 'white';
  const mine = counts[mySide];
  return (
    <div className={styles.analysisHead}>
      <div className={styles.accuracies}>
        <span>
          <strong>{formatAccuracy(accuracy[mySide])}</strong> my accuracy
        </span>
        <span>
          <strong>{formatAccuracy(accuracy[opponent])}</strong> opponent
        </span>
      </div>
      <div className={styles.badges}>
        <Badge tone="danger">{countLabel(mine.blunders, 'Blunder', 'Blunders')}</Badge>
        <Badge tone="accent">{countLabel(mine.mistakes, 'Mistake', 'Mistakes')}</Badge>
        <Badge tone="neutral">{countLabel(mine.inaccuracies, 'Inaccuracy', 'Inaccuracies')}</Badge>
      </div>
    </div>
  );
}
