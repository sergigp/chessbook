import { Link, useLocation, useNavigate } from 'react-router';
import type { AnalysisListSummary } from '@chessbook/domain/games/analysis-list-summary';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import { formatAccuracy } from '../../lib/analysis-labels';
import { formatGameDate, RESULT_LABELS } from '../../lib/game-labels';
import { offBookText } from '../../lib/off-book';
import { routes } from '../../routes';
import styles from './games.module.css';

/** One row per game; clicking anywhere on it opens its page, like its "Review" link. */
export function GamesTable({ games }: { readonly games: readonly GameListItem[] }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const back = { from: `${pathname}${search}` };
  return (
    <div className={styles.tableScroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Opponent</th>
            <th scope="col">Result</th>
            <th scope="col">Accuracy</th>
            <th scope="col">Opening</th>
            <th scope="col">Where it went off-book</th>
            <th scope="col">Date</th>
            <th scope="col" aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {games.map((game) => (
            <tr
              key={game.gameId}
              className={styles.clickableRow}
              onClick={(event) => {
                // the link navigates by itself
                if (event.target instanceof Element && event.target.closest('a')) return;
                void navigate(routes.game(game.gameId), { state: back });
              }}
            >
              <td>
                <strong>{game.opponent}</strong> <span className={styles.hint}>{game.opponentRating}</span>
              </td>
              <td data-result={game.result}>{RESULT_LABELS[game.result]}</td>
              <td>
                <AnalysisCell analysis={game.analysis} />
              </td>
              <td>{game.openingName}</td>
              <td>{offBookText(game)}</td>
              <td>{formatGameDate(game.playedAt, new Date())}</td>
              <td>
                <Link className={styles.link} to={routes.game(game.gameId)} state={back}>
                  Review
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** My accuracy and a dot counting my blunders and mistakes; "Analysing…" while pending. */
function AnalysisCell({ analysis }: { readonly analysis: AnalysisListSummary | undefined }) {
  if (!analysis || analysis.status === 'failed') return null;
  if (analysis.status !== 'done') return <span className={styles.hint}>Analysing…</span>;
  const errors = (analysis.blunders ?? 0) + (analysis.mistakes ?? 0);
  const tone = (analysis.blunders ?? 0) > 0 ? 'blunder' : 'mistake';
  return (
    <span className={styles.accuracy}>
      {analysis.accuracy !== undefined && formatAccuracy(analysis.accuracy)}
      {errors > 0 && (
        <span className={styles.errorDot} data-tone={tone} title={`${errors} blunders and mistakes`}>
          {errors}
        </span>
      )}
    </span>
  );
}
