import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { epdAfterLine } from '@chessbook/domain/chess/position';
import { sanLine } from '@chessbook/domain/chess/san-line';
import { BoardLayout } from '../components/board/board-layout';
import { EvalBar } from '../components/board/eval-bar';
import { Chessboard } from '../components/board/chessboard';
import { MoveList } from '../components/board/move-list';
import { SidePanel } from '../components/board/side-panel';
import { AnalysisHeader } from '../components/games/analysis-header';
import { EvalGraph } from '../components/games/eval-graph';
import { MistakesList } from '../components/games/mistakes-list';
import { CoachSummary } from '../components/games/coach-summary';
import { CoachChat } from '../components/games/coach-chat';
import type { CoachMoves } from '../components/games/coach-move-text';
import { GameEnginePanel } from '../components/games/game-engine-panel';
import { GameMoveControls } from '../components/games/game-move-controls';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/ui/empty-state';
import { PanelSection } from '../components/ui/panel-section';
import { Skeleton } from '../components/ui/skeleton';
import { useGameAnalysisBoard } from '../hooks/use-game-analysis-board';
import { formatGameDate, gameSiteName, RESULT_LABELS } from '../lib/game-labels';
import {
  backToGame,
  boardArrows,
  boardBadge,
  boardAtFlag,
  boardLine,
  boardWithRefutation,
  moveAnnotations,
  showGamePly,
  showVariationPly,
  type GameBoardState,
} from '../lib/game-board';
import { gameView } from '../lib/game-view';
import { offBookText } from '../lib/off-book';
import { moveVerdict } from '../lib/move-verdict';
import { useGameAnalysis, useGames, useRequestCoach, useRequestGameAnalysis } from '../queries/games';
import { useSettings } from '../queries/settings';
import { useStockfish } from '../hooks/use-stockfish';
import { useStoredFlag } from '../hooks/use-stored-flag';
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
  const {
    board,
    line: steppedLine,
    animating,
    path,
    show,
    goTo,
    play,
  } = useGameAnalysisBoard(game.moves, view.startPly);
  const showPly = (ply: number) => show(showGamePly(board, ply));
  // the board a hovered move of a coach text shows over the committed one
  const [hovered, setHovered] = useState<GameBoardState>();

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
  // a coach-text move on the board: a game ply keeps the variation listed, and the selected mistake stays
  const onBoard = (next: GameBoardState): GameBoardState => ({
    ...next,
    variation: next.variation ?? board.variation,
    selected: board.selected,
  });
  // a preview is drawn at once
  const shown = hovered ? onBoard(hovered) : board;
  const line = hovered ? boardLine(game.moves, shown) : steppedLine;
  const moves: CoachMoves = {
    game: { moves: game.moves, sans: game.sanMoves },
    onPreview: setHovered,
    onSelect: (next) => {
      setHovered(undefined);
      show(onBoard(next));
    },
  };
  const { variation } = board;
  const variationSans = variation
    ? sanLine(epdAfterLine(game.moves.slice(0, variation.fromPly)) ?? START_EPD, variation.moves)
    : [];
  const epd = epdAfterLine([...line]) ?? START_EPD;
  // the engine stays on the position picked: a hover preview would reflow the panel under the pointer
  const pickedEpd = epdAfterLine([...steppedLine]) ?? START_EPD;
  const [engineEnabled, setEngineEnabled] = useStoredFlag('games.engine', true);
  const engine = useStockfish(pickedEpd, { enabled: engineEnabled, multiPv: 5 });
  const rating = game.opponentRating === undefined ? '' : ` (${game.opponentRating})`;
  const back = BackState.safeParse(state).data?.from ?? routes.games();
  const { repertoireId, practiceLine, buildLine } = view;

  const arrows = boardArrows(shown, flagged, view);
  const annotations = moveAnnotations(result?.moves ?? []);

  const select = (flag: FlaggedMove) => show(boardAtFlag(board, flag));
  const showRefutation = (flag: FlaggedMove) => show(boardWithRefutation(game.moves, flag), true);

  return (
    <BoardLayout
      board={
        <Chessboard
          epd={epd}
          orientation={game.mySide}
          movableColor={animating ? 'none' : undefined}
          onMove={(uci) => play([uci])}
          lastMove={line.at(-1)}
          arrows={arrows}
          badge={result && !animating ? boardBadge(shown, game.moves, result.moves) : undefined}
          animation={settings.animation}
          sound={false}
        />
      }
      evalBar={
        engineEnabled &&
        engine.available && (
          <EvalBar
            cp={engine.cp}
            mate={engine.mate}
            depth={engine.depth}
            thinking={engine.thinking}
            orientation={game.mySide}
          />
        )
      }
      underBoard={
        <>
          <GameMoveControls
            {...path}
            onNavigate={goTo}
            onBackToGame={board.variationPly > 0 ? () => show(backToGame(board)) : undefined}
          />
          {result && (
            <EvalGraph positions={result.positions} flagged={flagged} currentPly={board.ply} onSelectPly={showPly} />
          )}
          <MoveList
            sans={game.sanMoves}
            currentPly={shown.variationPly === 0 ? shown.ply : -1}
            onSelectPly={showPly}
            openingName={game.openingName ?? ''}
            annotations={annotations}
            variation={
              variation && {
                fromPly: variation.fromPly,
                sans: variationSans,
                currentPly: hovered ? 0 : board.variationPly,
                onSelectPly: (variationPly) => show(showVariationPly(board, variationPly)),
              }
            }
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
          <GameEnginePanel
            enabled={engineEnabled}
            onToggle={setEngineEnabled}
            engine={engine}
            verdict={result && board.variationPly === 0 ? moveVerdict(result, game.moves, board.ply) : undefined}
            epd={pickedEpd}
            startPly={steppedLine.length}
            onPlay={play}
          />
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
                retrying={requestCoach.isPending}
                onRetry={() => requestCoach.mutate({ force: true })}
                moves={moves}
              />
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
                moves={moves}
                onExplain={
                  coach?.availability === 'available' ? (flag) => requestCoach.mutate({ ply: flag.ply }) : undefined
                }
              />
            </PanelSection>
          )}
          {coach?.availability === 'available' && (
            <PanelSection title="Ask your coach">
              <CoachChat
                gameId={game.gameId}
                ply={board.ply}
                inVariation={board.variationPly > 0}
                sans={game.sanMoves}
                moves={moves}
              />
            </PanelSection>
          )}
        </SidePanel>
      }
    />
  );
}
