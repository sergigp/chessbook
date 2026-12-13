import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import { epdAfterLine } from '@chessbook/domain/chess/position';
import { BoardLayout } from '../components/board/board-layout';
import { Chessboard } from '../components/board/chessboard';
import { MoveList } from '../components/board/move-list';
import { SidePanel } from '../components/board/side-panel';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/ui/empty-state';
import { Skeleton } from '../components/ui/skeleton';
import { formatGameDate, gameSiteName, RESULT_LABELS } from '../lib/game-labels';
import { gameView } from '../lib/game-view';
import { offBookText } from '../lib/off-book';
import { useGames } from '../queries/games';
import { useSettings } from '../queries/settings';
import { routes } from '../routes';
import styles from '../components/games/games.module.css';

/** Router state of a game opened from the list: where "My games" goes back to. */
const BackState = z.object({ from: z.string().startsWith('/games') });

/** `/games/:gameId`: one game on the board, at the point it left the book. */
export function GameScreen() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const games = useGames();
  if (games.isError) return <EmptyState title="Could not load your games" description={games.error.message} />;
  if (!games.data) return <Skeleton height={240} shape="block" />;
  const game = games.data.find((item) => item.gameId === gameId);
  if (!game) {
    return (
      <EmptyState
        title="Game not found"
        description="It may not be among your synced games."
        action={<Button onClick={() => void navigate(routes.games())}>Back to My games</Button>}
      />
    );
  }
  return <GameBoard key={game.gameId} game={game} />;
}

function GameBoard({ game }: { readonly game: GameListItem }) {
  const { state } = useLocation();
  const { settings } = useSettings();
  const view = gameView(game);
  const [ply, setPly] = useState(view.startPly);
  const line = game.moves.slice(0, ply);
  const rating = game.opponentRating === undefined ? '' : ` (${game.opponentRating})`;
  const back = BackState.safeParse(state).data?.from ?? routes.games();
  const { repertoireId, practiceLine, buildLine } = view;
  return (
    <BoardLayout
      board={
        <Chessboard
          epd={epdAfterLine(line) ?? ''}
          orientation={game.mySide}
          movableColor="none"
          lastMove={line.at(-1)}
          arrows={
            ply === view.startPly
              ? view.arrows.map(({ from, to, tone }) => ({ from, to, brush: tone === 'played' ? 'red' : 'green' }))
              : []
          }
          animation={settings.animation}
          sound={false}
        />
      }
      underBoard={
        <MoveList sans={game.sanMoves} currentPly={ply} onSelectPly={setPly} openingName={game.openingName ?? ''} />
      }
      panel={
        <SidePanel
          title={`vs ${game.opponent}${rating}`}
          subtitle={`${RESULT_LABELS[game.result]} · ${formatGameDate(game.playedAt, new Date())}`}
          actions={
            <Link className={styles.link} to={back}>
              My games
            </Link>
          }
        >
          <div className={styles.details}>
            <p>{offBookText(game)}</p>
            {repertoireId && practiceLine && (
              <Link className={styles.fixes} to={routes.practice(repertoireId, { all: true, line: practiceLine })}>
                Practice this line
              </Link>
            )}
            {repertoireId && buildLine && (
              <Link className={styles.fixes} to={routes.build(repertoireId, buildLine)}>
                Build from here
              </Link>
            )}
            <a className={styles.link} href={game.url} target="_blank" rel="noreferrer">
              Open on {gameSiteName(game.source)}
            </a>
          </div>
        </SidePanel>
      }
    />
  );
}
