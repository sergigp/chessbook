import { useState } from 'react';
import { Uci } from '@chessbook/domain/chess/uci';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';
import type { Settings } from '@chessbook/domain/settings/settings';
import { useAnalysisBoard } from '../../hooks/use-analysis-board';
import { useMistakeExplanation } from '../../hooks/use-mistake-explanation';
import { useTrainPuzzle } from '../../hooks/use-train-puzzle';
import { positionAfter } from '../../lib/position-after';
import { uciSquares } from '../../lib/board-position';
import type { TrainEvent, TrainState } from '../../lib/train-reducer';
import { BoardLayout } from '../board/board-layout';
import { Chessboard, type ChessboardProps } from '../board/chessboard';
import { EvalBar } from '../board/eval-bar';
import { MoveList } from '../board/move-list';
import { SidePanel } from '../board/side-panel';
import { PanelSection } from '../ui/panel-section';
import { trainSessionProgress } from '../../lib/train-session-progress';
import { SessionProgress } from './session-progress';
import { CommonReplies } from './common-replies';
import { TrainAnalysisPanel } from './train-analysis-panel';
import { TrainFeedback } from './train-feedback';
import styles from './train.module.css';

export interface TrainPuzzleViewProps {
  readonly puzzle: TrainPuzzle;
  readonly state: TrainState;
  readonly total: number;
  readonly streak: number;
  readonly animation: Settings['animation'];
  readonly dispatch: (event: TrainEvent) => void;
  readonly onExit: () => void;
}

/** One position of a session: the board, the prompt and, once it ends, the feedback. */
export function TrainPuzzleView({ puzzle, state, total, streak, animation, dispatch, onExit }: TrainPuzzleViewProps) {
  const { start, uncheckable, move } = useTrainPuzzle(puzzle, state, dispatch);
  const finished = state.phase === 'finished';
  const board = boardOf(puzzle, state, start);
  const explanation = useMistakeExplanation(puzzle, state);
  // the refutation "Show on board" asked to see
  const [shownMoves, setShownMoves] = useState<readonly Uci[]>();
  const analysisBoard = useAnalysisBoard(positionAfter(puzzle.id, state.moves.slice(0, -1)), {
    open: finished,
    engineEnabled: !explanation?.searching,
    ...(shownMoves && { initialMoves: shownMoves }),
  });

  const startPly = puzzle.line.length + state.moves.length - 1;
  const { engine, line } = analysisBoard;

  return (
    <BoardLayout
      board={
        finished ? (
          <Chessboard
            // a fresh board drops the piece I moved
            key="analysis"
            epd={analysisBoard.epd}
            orientation={puzzle.mySide}
            lastMove={line.moves[line.ply - 1] ?? board.lastMove}
            arrows={line.ply === 0 ? (board.arrows ?? []) : []}
            animation={animation}
            onMove={(uci) => analysisBoard.play([uci])}
          />
        ) : (
          <Chessboard
            key="playing"
            {...board}
            orientation={puzzle.mySide}
            movableColor={state.phase === 'awaiting' ? puzzle.mySide : 'none'}
            animation={animation}
            onMove={move}
          />
        )
      }
      evalBar={
        finished &&
        engine.available && (
          <EvalBar
            cp={engine.cp}
            mate={engine.mate}
            depth={engine.depth}
            thinking={engine.thinking}
            orientation={puzzle.mySide}
          />
        )
      }
      underBoard={
        finished && (
          <MoveList
            sans={analysisBoard.sans}
            startPly={startPly}
            currentPly={startPly + line.ply}
            onSelectPly={(ply) => analysisBoard.goTo(ply - startPly)}
          />
        )
      }
      panel={
        <SidePanel title="Train" subtitle={`Position ${state.index + 1} of ${total}`} onBack={onExit}>
          <div className={styles.panel}>
            <PanelSection title="Session">
              <SessionProgress progress={trainSessionProgress(total, state.results, state.index)} />
              <p className={styles.streak}>Streak: {streak}</p>
            </PanelSection>
            {state.phase === 'awaiting' && <p>Find a good move</p>}
            {state.phase === 'checking' && <p>Checking your move…</p>}
            {uncheckable && state.phase === 'awaiting' && (
              <p role="alert">This move can't be checked here, try another one</p>
            )}
            {finished && (
              <>
                <TrainFeedback
                  puzzle={puzzle}
                  state={state}
                  explanation={explanation}
                  // a copy, so that asking again shows them again
                  onShowOnBoard={(moves) => setShownMoves([...moves])}
                  onNext={() => dispatch({ type: 'next' })}
                />
                <PanelSection title="Analysis">
                  <TrainAnalysisPanel board={analysisBoard} startPly={startPly} />
                </PanelSection>
                <CommonReplies
                  line={[
                    ...puzzle.line,
                    ...parsedUcis([...state.moves.slice(0, -1), ...line.moves.slice(0, line.ply)]),
                  ]}
                  onPlay={(uci) => analysisBoard.play([uci])}
                />
              </>
            )}
          </div>
        </SidePanel>
      }
    />
  );
}

function parsedUcis(moves: readonly string[]): Uci[] {
  return moves.map((move) => Uci.parse(move));
}

/** Before the context move: the position before it. Finished: before my last move, with the best one as an arrow. */
function boardOf(
  puzzle: TrainPuzzle,
  { phase, moves, step }: TrainState,
  start: ReturnType<typeof useTrainPuzzle>['start'],
): Pick<ChessboardProps, 'epd' | 'lastMove' | 'arrows'> {
  if (phase === 'context') return { epd: start.contextEpd };
  const finished = phase === 'finished';
  const shown = finished ? moves.slice(0, -1) : moves;
  const [from, to] = uciSquares(puzzle.solution[2 * step] ?? '');
  return {
    epd: positionAfter(puzzle.id, shown),
    lastMove: shown.at(-1) ?? start.lastMove,
    arrows: finished ? [{ from, to, brush: 'green' }] : [],
  };
}
