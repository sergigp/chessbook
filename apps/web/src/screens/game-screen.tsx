import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import { epdAfterLine } from '@chessbook/domain/chess/position';
import { BoardLayout } from '../components/board/board-layout';
import { Chessboard } from '../components/board/chessboard';
import { MoveList } from '../components/board/move-list';
import { SidePanel } from '../components/board/side-panel';
import { AnalysisHeader } from '../components/games/analysis-header';
import { EvalGraph } from '../components/games/eval-graph';
import { MistakesList } from '../components/games/mistakes-list';
import { CoachSummary } from '../components/games/coach-summary';
import { CoachChat } from '../components/games/coach-chat';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/ui/empty-state';
import { PanelSection } from '../components/ui/panel-section';
import { Skeleton } from '../components/ui/skeleton';
import { useSteppedLine } from '../hooks/use-stepped-line';
import { formatGameDate, gameSiteName, RESULT_LABELS } from '../lib/game-labels';
import {
  boardArrows,
  boardAtFlag,
  boardAtPly,
  boardLine,
  boardWithRefutation,
  moveAnnotations,
  type GameBoardState,
} from '../lib/game-board';
import { gameView } from '../lib/game-view';
import { offBookText } from '../lib/off-book';
import { useGameAnalysis, useGames, useRequestCoach, useRequestGameAnalysis } from '../queries/games';
import { useSettings } from '../queries/settings';
import { routes } from '../routes';
import styles from '../components/games/games.module.css';

/** Router state of a game opened from the list: where "My games" goes back to. */
const BackState = z.object({ from: z.string().startsWith('/games') });

/** `/games/:gameId`: one game on the board, at the point it left the book, with its engine analysis. */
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
  const analysis = useGameAnalysis(game.gameId);
  const request = useRequestGameAnalysis(game.gameId);
  const requestCoach = useRequestCoach(game.gameId);
  const requested = useRef(false);
  const [board, setBoard] = useState<GameBoardState>(boardAtPly(view.startPly));
  const showPly = (ply: number) => setBoard(boardAtPly(ply));

  const status = analysis.data?.status;
  useEffect(() => {
    if (status !== 'none' || requested.current) return;
    requested.current = true;
    request.mutate(false);
  }, [status, request]);

  const result = analysis.data?.result;
  const coach = analysis.data?.coach;
  const explanations = new Map(coach?.explanations.map((text) => [text.ply, text]));
  const flagged = result?.flagged ?? [];
  const target = useMemo(() => boardLine(game.moves, board), [game.moves, board]);
  const { line } = useSteppedLine(target);
  const rating = game.opponentRating === undefined ? '' : ` (${game.opponentRating})`;
  const back = BackState.safeParse(state).data?.from ?? routes.games();
  const { repertoireId, practiceLine, buildLine } = view;

  const arrows = boardArrows(board, flagged, view);
  const annotations = moveAnnotations(flagged);

  const select = (flag: FlaggedMove) => setBoard(boardAtFlag(flag));
  const showRefutation = (flag: FlaggedMove) => setBoard(boardWithRefutation(game.moves, flag));

  return (
    <BoardLayout
      board={
        <Chessboard
          epd={epdAfterLine([...line]) ?? ''}
          orientation={game.mySide}
          movableColor="none"
          lastMove={line.at(-1)}
          arrows={arrows}
          animation={settings.animation}
          sound={false}
        />
      }
      underBoard={
        <>
          {result && (
            <EvalGraph positions={result.positions} flagged={flagged} currentPly={board.ply} onSelectPly={showPly} />
          )}
          <MoveList
            sans={game.sanMoves}
            currentPly={board.preview.length === 0 ? board.ply : -1}
            onSelectPly={showPly}
            openingName={game.openingName ?? ''}
            annotations={annotations}
          />
        </>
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
            <AnalysisHeader analysis={analysis.data} mySide={game.mySide} />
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
          {coach && (
            <PanelSection title="AI coach">
              <CoachSummary
                coach={coach}
                regenerating={requestCoach.isPending}
                onRegenerate={() => requestCoach.mutate({ force: true })}
              />
            </PanelSection>
          )}
          {coach?.availability === 'available' && (
            <PanelSection title="Ask your coach">
              <CoachChat gameId={game.gameId} ply={board.ply} sans={game.sanMoves} />
            </PanelSection>
          )}
          {result && (
            <PanelSection title="Mistakes">
              <MistakesList
                flagged={flagged}
                positions={result.positions}
                selected={board.selected}
                onSelect={select}
                onShowRefutation={showRefutation}
                explanations={explanations}
                onExplain={
                  coach?.availability === 'available' ? (flag) => requestCoach.mutate({ ply: flag.ply }) : undefined
                }
              />
            </PanelSection>
          )}
        </SidePanel>
      }
    />
  );
}
