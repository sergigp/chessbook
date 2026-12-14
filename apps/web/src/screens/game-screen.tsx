import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { z } from 'zod';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import type { Score } from '@chessbook/domain/chess/score';
import type { Uci } from '@chessbook/domain/chess/uci';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { epdAfterLine } from '@chessbook/domain/chess/position';
import { sanLine } from '@chessbook/domain/chess/san-line';
import { BoardLayout } from '../components/board/board-layout';
import { EvalBar } from '../components/board/eval-bar';
import { Chessboard } from '../components/board/chessboard';
import { MoveList } from '../components/board/move-list';
import { CoachSummary } from '../components/games/coach-summary';
import { CoachTab } from '../components/games/coach-tab';
import type { CoachMoves } from '../components/games/coach-move-text';
import { EvalGraph } from '../components/games/eval-graph';
import { GameHeader } from '../components/games/game-header';
import { GameNavBar } from '../components/games/game-nav-bar';
import { KeyMoments } from '../components/games/key-moments';
import { MovesTab } from '../components/games/moves-tab';
import { PlayerBar } from '../components/games/player-bar';
import { ReviewTab } from '../components/games/review-tab';
import { YourLineCard } from '../components/games/your-line-card';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/ui/empty-state';
import { Skeleton } from '../components/ui/skeleton';
import { Tabs } from '../components/ui/tabs';
import { useAutoplay } from '../hooks/use-autoplay';
import { useGameAnalysisBoard } from '../hooks/use-game-analysis-board';
import { usePracticeAttempt } from '../hooks/use-practice-attempt';
import { useStockfish } from '../hooks/use-stockfish';
import { useStoredFlag } from '../hooks/use-stored-flag';
import { capturedMaterial } from '../lib/captured-material';
import { recordableScore } from '../lib/engine-score';
import {
  backToGame,
  boardArrows,
  boardAtFlag,
  boardAtPly,
  boardBadge,
  boardLine,
  boardWithRefutation,
  moveAnnotations,
  playOnBoard,
  showGamePly,
  showVariationPly,
  toggleFlag,
  type GameBoardState,
} from '../lib/game-board';
import { gameTabOf, type GameTab } from '../lib/game-tab';
import { gameView } from '../lib/game-view';
import { keyMoments } from '../lib/key-moments';
import { moveTimes } from '../lib/move-times';
import { playerClocks } from '../lib/player-clocks';
import { accuracyLine } from '../lib/review-counts';
import { yourLineTitle, yourLineVerdict } from '../lib/your-line';
import { useGameAnalysis, useGames, useRequestCoach, useRequestGameAnalysis } from '../queries/games';
import { useSettings } from '../queries/settings';
import { routes } from '../routes';
import styles from '../components/games/games.module.css';

/** Router state of a game opened from the list: where "My games" goes back to. */
const BackState = z.object({ from: z.string().startsWith('/games') });

/** The depth from which the engine's score of my move grades it. */
const GRADING_DEPTH = 12;

const TABS: readonly { readonly id: GameTab; readonly label: string }[] = [
  { id: 'review', label: 'Review' },
  { id: 'moves', label: 'Moves' },
  { id: 'coach', label: 'Coach' },
];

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
  const [params, setParams] = useSearchParams();
  const tab = gameTabOf(params.get('tab'));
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
  // the board a hovered move of a coach text shows over the committed one
  const [hovered, setHovered] = useState<GameBoardState>();
  const [flipped, setFlipped] = useState(false);
  // the Coach tab was opened from a key moment: its field takes the focus
  const [asking, setAsking] = useState(false);
  const autoplay = useAutoplay(path, goTo);

  const status = analysis.data?.status;
  useEffect(() => {
    if (status !== 'none' || requested.current) return;
    requested.current = true;
    request.mutate(false);
  }, [status, request]);

  const result = analysis.data?.result;
  const coach = analysis.data?.coach;
  const coachAvailable = coach?.availability === 'available';
  const explanations = new Map(coach?.explanations.map((text) => [text.ply, text]));
  const flagged = result?.flagged ?? [];
  // a coach-text move on the board: a game ply keeps the variation listed, and the open moment stays
  const onBoard = (next: GameBoardState): GameBoardState => ({
    ...next,
    variation: next.variation ?? board.variation,
    selected: board.selected,
  });
  // a preview is drawn at once
  const shown = hovered ? onBoard(hovered) : board;
  const line = hovered ? boardLine(game.moves, shown) : steppedLine;
  // every way of showing another position but autoplay's own stops it
  const showStopped = (next: GameBoardState, steps = false) => {
    autoplay.stop();
    show(next, steps);
  };
  const playStopped = (played: readonly Uci[]) => {
    autoplay.stop();
    play(played);
  };
  const showPly = (ply: number) => showStopped(showGamePly(board, ply));
  const moves: CoachMoves = {
    game: { moves: game.moves, sans: game.sanMoves },
    onPreview: setHovered,
    onSelect: (next) => {
      setHovered(undefined);
      showStopped(onBoard(next));
    },
  };
  const { variation } = board;
  const inVariation = board.variationPly > 0;
  const momentOpen = board.selected !== undefined;
  const variationSans = variation
    ? sanLine(epdAfterLine(game.moves.slice(0, variation.fromPly)) ?? START_EPD, variation.moves)
    : [];
  const epd = epdAfterLine([...line]) ?? START_EPD;
  // the engine stays on the position picked: a hover preview would reflow the panel under the pointer
  const pickedEpd = epdAfterLine([...steppedLine]) ?? START_EPD;
  const [engineEnabled, setEngineEnabled] = useStoredFlag('games.engine', true);
  // a line of my own is always analysed
  const engineRuns = engineEnabled || inVariation;
  const engine = useStockfish(pickedEpd, { enabled: engineRuns, multiPv: 3 });
  const atFirstMove = board.variationPly === 1;
  const gradable = atFirstMove && !animating && engine.depth >= GRADING_DEPTH;
  const firstUci = variation?.moves[0];
  const gradedScore = gradable ? recordableScore(engine) : undefined;
  // my first move's score, kept while I explore the line past it
  const [kept, setKept] = useState<{ readonly fromPly: number; readonly uci: Uci; readonly score: Score }>();
  const keptFor = kept && kept.fromPly === variation?.fromPly && kept.uci === firstUci ? kept : undefined;
  if (variation && firstUci && gradedScore && JSON.stringify(keptFor?.score) !== JSON.stringify(gradedScore)) {
    setKept({ fromPly: variation.fromPly, uci: firstUci, score: gradedScore });
  }
  const keptScore = keptFor?.score;
  const verdict =
    variation && inVariation
      ? yourLineVerdict({
          moves: game.moves,
          result,
          variation,
          firstMoveScore: gradedScore ?? keptScore,
          // the engine only checks my move while the position after it is shown
          engineAvailable: engine.available && atFirstMove,
        })
      : undefined;
  const attempt = usePracticeAttempt(game, flagged, verdict, inVariation ? variation : undefined);

  const orientation = flipped ? (game.mySide === 'white' ? 'black' : 'white') : game.mySide;
  const opponentSide = game.mySide === 'white' ? 'black' : 'white';
  const clocks = playerClocks(game.clocks, game.clockControl, board.ply, game.mySide);
  const material = capturedMaterial(epd);
  const myName = game.source === 'lichess' ? settings.lichessUsername : settings.chesscomUsername;
  const mine = (
    <PlayerBar
      label="You"
      name={myName ?? 'You'}
      rating={game.myRating}
      side={game.mySide}
      material={material[game.mySide]}
      clock={clocks[game.mySide]}
      spent={clocks.mySpent}
    />
  );
  const theirs = (
    <PlayerBar
      label="Opponent"
      name={game.opponent}
      rating={game.opponentRating}
      side={opponentSide}
      material={material[opponentSide]}
      clock={clocks[opponentSide]}
    />
  );

  const setTab = (next: GameTab) => {
    setAsking(false);
    setHovered(undefined);
    setParams({ tab: next }, { state, replace: true });
  };
  const tryBest = (flag: FlaggedMove) =>
    showStopped(playOnBoard(game.moves, boardAtFlag(board, flag), [flag.bestUci]), true);
  const ask = (flag: FlaggedMove) => {
    showStopped(boardAtPly(flag.ply + 1));
    setTab('coach');
    setAsking(true);
  };
  const back = BackState.safeParse(state).data?.from ?? routes.games();

  return (
    <BoardLayout
      board={
        <Chessboard
          epd={epd}
          orientation={orientation}
          movableColor={animating ? 'none' : undefined}
          onMove={(uci) => {
            attempt.onPlay(board, [uci]);
            playStopped([uci]);
          }}
          lastMove={line.at(-1)}
          arrows={boardArrows(shown, flagged, view)}
          badge={result && !animating ? boardBadge(shown, game.moves, result.moves) : undefined}
          animation={settings.animation}
          sound={false}
        />
      }
      evalBar={
        engineRuns &&
        engine.available && (
          <EvalBar
            cp={engine.cp}
            mate={engine.mate}
            depth={engine.depth}
            thinking={engine.thinking}
            orientation={orientation}
          />
        )
      }
      aboveBoard={flipped ? mine : theirs}
      belowBoard={flipped ? theirs : mine}
      panel={
        <div className={styles.review}>
          <GameHeader game={game} backTo={back} />
          {result && (
            <div className={styles.reviewGraph}>
              <EvalGraph positions={result.positions} flagged={flagged} currentPly={board.ply} onSelectPly={showPly} />
            </div>
          )}
          <div className={styles.reviewTabs}>
            <Tabs items={TABS} value={tab} onChange={setTab} label="Game" />
          </div>
          <div className={styles.reviewBody} role="tabpanel">
            {tab === 'review' && (
              <ReviewTab
                game={game}
                view={view}
                analysis={analysis.data}
                momentOpen={momentOpen}
                summary={
                  coach && (
                    <CoachSummary
                      coach={coach}
                      retrying={requestCoach.isPending}
                      onRetry={() => requestCoach.mutate({ force: true })}
                      moves={moves}
                      compact={momentOpen}
                    />
                  )
                }
                yourLine={
                  variation &&
                  verdict && (
                    <YourLineCard
                      title={yourLineTitle(game.moves, game.sanMoves, result?.moves, variation)}
                      verdict={verdict}
                      engineAvailable={engine.available}
                      engineDepth={engineEnabled ? undefined : engine.depth}
                      lines={engine.lines}
                      epd={pickedEpd}
                      startPly={steppedLine.length}
                      onPlay={playStopped}
                      practice={attempt.status}
                      onBack={() => showStopped(backToGame(board))}
                    />
                  )
                }
                keyMoments={
                  result && (
                    <KeyMoments
                      moments={keyMoments(result, game.clocks)}
                      open={board.selected}
                      onToggle={(flag) => showStopped(toggleFlag(board, flag))}
                      onTry={tryBest}
                      onShowRefutation={(flag) => showStopped(boardWithRefutation(game.moves, flag), true)}
                      explanations={explanations}
                      onExplain={coachAvailable ? (flag) => requestCoach.mutate({ ply: flag.ply }) : undefined}
                      onAsk={coachAvailable ? ask : undefined}
                      moves={moves}
                    />
                  )
                }
              />
            )}
            {tab === 'moves' && (
              <MovesTab
                accuracy={result && accuracyLine(result, game.mySide, game.opponent)}
                engineEnabled={engineEnabled}
                onToggleEngine={setEngineEnabled}
                engine={engine}
                epd={pickedEpd}
                startPly={steppedLine.length}
                onPlay={playStopped}
                onBackToGame={inVariation ? () => showStopped(backToGame(board)) : undefined}
                moveList={
                  <MoveList
                    sans={game.sanMoves}
                    currentPly={shown.variationPly === 0 ? shown.ply : -1}
                    onSelectPly={showPly}
                    annotations={moveAnnotations(result?.moves ?? [])}
                    times={moveTimes(game.clocks)}
                    variation={
                      variation && {
                        fromPly: variation.fromPly,
                        sans: variationSans,
                        currentPly: hovered ? 0 : board.variationPly,
                        onSelectPly: (variationPly) => showStopped(showVariationPly(board, variationPly)),
                      }
                    }
                  />
                }
              />
            )}
            {tab === 'coach' && coach && (
              <CoachTab
                gameId={game.gameId}
                availability={coach.availability}
                ply={board.ply}
                onMyFlag={!inVariation && flagged.some((flag) => flag.ply === board.ply - 1)}
                sans={game.sanMoves}
                moves={moves}
                focused={asking}
              />
            )}
          </div>
          <GameNavBar
            {...path}
            onNavigate={(ply) => {
              autoplay.stop();
              goTo(ply);
            }}
            autoplay={autoplay}
            onFlip={() => setFlipped(!flipped)}
          />
        </div>
      }
    />
  );
}
