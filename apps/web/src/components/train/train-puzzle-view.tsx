import { useState } from 'react';
import type { Uci } from '@chessbook/domain/chess/uci';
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
}

/** One position of a session: the board, the prompt and, once it ends, the feedback. */
export function TrainPuzzleView({ puzzle, state, total, streak, animation, dispatch }: TrainPuzzleViewProps) {
  const { start, uncheckable, move } = useTrainPuzzle(puzzle, state, dispatch);
  const finished = state.phase === 'finished';
  const board = boardOf(puzzle, state, start);
  const explanation = useMistakeExplanation(puzzle, state);
  const [analysis, setAnalysis] = useState<{ readonly initialMoves?: readonly Uci[] | undefined }>();
  const analysisBoard = useAnalysisBoard(positionAfter(puzzle.id, state.moves.slice(0, -1)), {
    open: analysis !== undefined,
    engineEnabled: !explanation?.searching,
    ...(analysis?.initialMoves && { initialMoves: analysis.initialMoves }),
  });

  const startPly = puzzle.line.length + state.moves.length - 1;
  const { engine } = analysisBoard;

  return (
    <BoardLayout
      board={
        analysis ? (
          <Chessboard
            key="analysis"
            epd={analysisBoard.epd}
            orientation={puzzle.mySide}
            lastMove={analysisBoard.line.moves[analysisBoard.line.ply - 1] ?? board.lastMove}
            animation={animation}
            onMove={(uci) => analysisBoard.play([uci])}
          />
        ) : (
          <Chessboard
            // a finished position goes back to before my move: a fresh board drops the piece I moved
            key={finished ? 'finished' : 'playing'}
            {...board}
            orientation={puzzle.mySide}
            movableColor={state.phase === 'awaiting' ? puzzle.mySide : 'none'}
            animation={animation}
            onMove={move}
          />
        )
      }
      evalBar={
        analysis &&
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
        analysis && (
          <MoveList
            sans={analysisBoard.sans}
            startPly={startPly}
            currentPly={startPly + analysisBoard.line.ply}
            onSelectPly={(ply) => analysisBoard.goTo(ply - startPly)}
          />
        )
      }
      panel={
        <SidePanel title="Train" subtitle={`Position ${state.index + 1} of ${total}`}>
          <div className={styles.panel}>
            <p className={styles.streak}>Streak: {streak}</p>
            {state.phase === 'awaiting' && <p>Find a good move</p>}
            {state.phase === 'checking' && <p>Checking your move…</p>}
            {uncheckable && state.phase === 'awaiting' && (
              <p role="alert">This move can't be checked here, try another one</p>
            )}
            {analysis && (
              <TrainAnalysisPanel board={analysisBoard} startPly={startPly} onClose={() => setAnalysis(undefined)} />
            )}
            {finished && (
              <TrainFeedback
                puzzle={puzzle}
                state={state}
                explanation={explanation}
                onShowOnBoard={(initialMoves) => setAnalysis({ initialMoves })}
                onAnalyse={() => setAnalysis((open) => open ?? {})}
                onNext={() => dispatch({ type: 'next' })}
              />
            )}
          </div>
        </SidePanel>
      }
    />
  );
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
