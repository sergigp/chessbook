import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { Settings } from '@chessbook/domain/settings/settings';
import type { TrainSession } from '@chessbook/domain/train/train-session';
import { positionGrade } from '../../lib/train-grade';
import { initialTrainState, trainReducer } from '../../lib/train-reducer';
import { useAnswerTrainPuzzle } from '../../queries/train';
import { TrainPuzzleView } from './train-puzzle-view';

export interface TrainSessionViewProps {
  readonly session: TrainSession;
  readonly animation: Settings['animation'];
}

/** The positions of a session one after the other; each answer is sent as its position ends. */
export function TrainSessionView({ session, animation }: TrainSessionViewProps) {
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

  if (!puzzle) return null;
  return (
    <TrainPuzzleView
      key={state.index}
      puzzle={puzzle}
      state={state}
      total={session.puzzles.length}
      streak={answer.data?.streak ?? session.streak}
      animation={animation}
      dispatch={dispatch}
    />
  );
}
