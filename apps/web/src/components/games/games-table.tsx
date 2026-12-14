import { Link, useNavigate } from 'react-router';
import type { AnalysisListSummary } from '@chessbook/domain/games/analysis-list-summary';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import type { Settings } from '@chessbook/domain/settings/settings';
import { formatAccuracy } from '../../lib/analysis-labels';
import { formatGameDate, RESULT_LABELS } from '../../lib/game-labels';
import { gamePlayers, type GamePlayer } from '../../lib/game-players';
import { routes } from '../../routes';
import styles from './games.module.css';

export interface GamesTableProps {
  readonly games: readonly GameListItem[];
  /** name me in my games */
  readonly usernames: Pick<Settings, 'lichessUsername' | 'chesscomUsername'>;
}

/** One row per game; clicking anywhere on it opens its page, like its "Review" link. */
export function GamesTable({ games, usernames }: GamesTableProps) {
  const navigate = useNavigate();
  return (
    <div className={styles.tableScroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">White</th>
            <th scope="col">Black</th>
            <th scope="col">Result</th>
            <th scope="col">Accuracy</th>
            <th scope="col">Opening</th>
            <th scope="col">Date</th>
            <th scope="col" aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {games.map((game) => {
            const { white, black } = gamePlayers(game, usernames);
            return (
              <tr
                key={game.gameId}
                className={styles.clickableRow}
                onClick={(event) => {
                  // the link navigates by itself
                  if (event.target instanceof Element && event.target.closest('a')) return;
                  void navigate(routes.game(game.gameId));
                }}
              >
                <td>
                  <PlayerCell player={white} />
                </td>
                <td>
                  <PlayerCell player={black} />
                </td>
                <td data-result={game.result}>{RESULT_LABELS[game.result]}</td>
                <td>
                  <AnalysisCell analysis={game.analysis} />
                </td>
                <td>{game.openingName}</td>
                <td>{formatGameDate(game.playedAt, new Date())}</td>
                <td>
                  <Link className={styles.link} to={routes.game(game.gameId)}>
                    Review
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PlayerCell({ player }: { readonly player: GamePlayer }) {
  return (
    <>
      <strong>{player.name}</strong> <span className={styles.hint}>{player.rating}</span>
    </>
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
