import { useEffect, useRef, useState } from 'react';
import type { Epd } from '@chessbook/domain/chess/epd';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { epdAfterLine } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';
import type { GameBoardState, GameVariation } from '../lib/game-board';
import { attemptedMoment } from '../lib/practice-attempt';
import type { YourLineVerdict } from '../lib/your-line';
import { useAnswerTrainPuzzle } from '../queries/train';

export interface PracticeAttempt {
  /** call before a move is played on the board */
  onPlay(board: GameBoardState, played: readonly Uci[]): void;
  /** of the attempt whose line is shown */
  readonly status: 'none' | 'pending' | 'saved' | { readonly error: string };
}

interface Attempt {
  readonly ply: number;
  readonly uci: Uci;
  readonly puzzleId: Epd;
}

/**
 * The first move played at each open key moment: once its `verdict` is graded it is sent as a Train answer. An attempt
 * left before that is lost.
 */
export function usePracticeAttempt(
  game: GameListItem,
  flagged: readonly FlaggedMove[],
  verdict: YourLineVerdict | undefined,
  variation: GameVariation | undefined,
): PracticeAttempt {
  const attempted = useRef(new Set<number>());
  const unsent = useRef<Attempt>(undefined);
  const [latest, setLatest] = useState<Attempt>();
  const { mutate, reset, isPending, isSuccess, error } = useAnswerTrainPuzzle();
  const shown = latest !== undefined && variation?.fromPly === latest.ply && variation.moves[0] === latest.uci;
  const grade = verdict?.kind === 'graded' ? verdict.grade : undefined;

  useEffect(() => {
    const attempt = unsent.current;
    if (!attempt) return;
    if (!shown) unsent.current = undefined;
    else if (grade) {
      unsent.current = undefined;
      mutate({ puzzleId: attempt.puzzleId, grade });
    }
  }, [shown, grade, mutate]);

  const onPlay = (board: GameBoardState, played: readonly Uci[]) => {
    const moment = attemptedMoment(board, game.moves, played, flagged, attempted.current);
    const [uci] = played;
    if (!moment || !uci) return;
    attempted.current.add(moment.ply);
    const puzzleId = epdAfterLine(game.moves.slice(0, moment.ply)) ?? START_EPD;
    const attempt = { ply: moment.ply, uci, puzzleId };
    unsent.current = attempt;
    reset();
    setLatest(attempt);
  };

  const status = !shown
    ? 'none'
    : error
      ? { error: error.message }
      : isSuccess
        ? 'saved'
        : isPending
          ? 'pending'
          : 'none';
  return { onPlay, status };
}
