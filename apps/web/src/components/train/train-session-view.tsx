import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { Settings } from '@chessbook/domain/settings/settings';
import type { TrainSession } from '@chessbook/domain/train/train-session';
import { trainSessionProgress } from '../../lib/train-session-progress';
import { trainSessionSummary } from '../../lib/train-session-summary';
import { positionGrade } from '../../lib/train-grade';
import { initialTrainState, trainReducer } from '../../lib/train-reducer';
import { useAnswerTrainPuzzle } from '../../queries/train';
import { TrainPuzzleView } from './train-puzzle-view';
import { TrainSummary } from './train-summary';

export interface TrainSessionViewProps {
  readonly session: TrainSession;
  readonly animation: Settings['animation'];
  readonly onRestart: () => void;
  /** back to the Train overview */
  readonly onExit: () => void;
}

/** The positions of a session one after the other; each answer is sent as its position ends. */
export function TrainSessionView({ session, animation, onRestart, onExit }: TrainSessionViewProps) {
  const reducer = useMemo(() => trainReducer(session.puzzles), [session.puzzles]);
  const [state, dispatch] = useReducer(reducer, initialTrainState);
  const answer = useAnswerTrainPuzzle();
  const { mutate } = answer;
  const answered = useRef(-1);
  const puzzle = session.puzzles[state.index];

  useEffect(() => {
    if (!puzzle || state.phase !== 'finished' || answered.current === state.index) return;
    answered.current = state.index;
    mutate({ puzzleId: puzzle.id, grade: positionGrade(state.stepGrades) });
  }, [puzzle, state, mutate]);

  const streak = answer.data?.streak ?? session.streak;
  if (!puzzle) {
    return (
      <TrainSummary
        summary={trainSessionSummary(session.puzzles, state.results)}
        progress={trainSessionProgress(session.puzzles.length, state.results, undefined)}
        streak={streak}
        onRestart={onRestart}
        onExit={onExit}
      />
    );
  }
  return (
    <TrainPuzzleView
      key={state.index}
      puzzle={puzzle}
      state={state}
      total={session.puzzles.length}
      streak={streak}
      animation={animation}
      dispatch={dispatch}
      onExit={onExit}
    />
  );
}
