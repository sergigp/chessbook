import { useEffect, useState } from 'react';
import type { Epd } from '@chessbook/domain/chess/epd';
import { legalUcis, playLine, playUci } from '@chessbook/domain/chess/position';
import type { Side } from '@chessbook/domain/chess/side';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { Score } from '@chessbook/domain/chess/score';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';
import { CHECKMATE_CP } from '@chessbook/domain/train/win-chance';
import { puzzleStart } from '../lib/puzzle-start';
import { toScore } from '../lib/to-score';
import { gradeTrainMove, type MoveToGrade } from '../lib/train-grade';
import { CHECK_DEPTH } from '../lib/train-line';
import type { TrainEvent, TrainState } from '../lib/train-reducer';
import { useStockfish } from './use-stockfish';

/** How long the position before the opponent's move, and my move before the engine's reply, stay on screen. */
const ANIMATION_PAUSE_MS = 500;

/**
 * Drives one position: shows the opponent's move, grades mine (with the browser engine when its score is unknown) and
 * plays the engine's reply of a forcing line.
 */
export function useTrainPuzzle(puzzle: TrainPuzzle, state: TrainState, dispatch: (event: TrainEvent) => void) {
  const [uncheckable, setUncheckable] = useState(false);
  const { phase, moves, step } = state;
  const epd = positionAfter(puzzle.id, moves);
  const engine = useStockfish(epd, { enabled: phase === 'checking', depth: CHECK_DEPTH });
  const { available, thinking, cp, mate } = engine;

  useEffect(() => {
    if (phase !== 'context' && phase !== 'replying') return;
    const event: TrainEvent = { type: phase === 'context' ? 'contextShown' : 'replied' };
    const timer = setTimeout(() => dispatch(event), ANIMATION_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [phase, dispatch]);

  useEffect(() => {
    if (phase !== 'checking' || (available && thinking)) return;
    const moveScore = available ? toScore({ cp, mate }) : undefined;
    const grade = moveScore && gradeTrainMove({ ...moveToGrade(puzzle, step, moves.at(-1) ?? ''), moveScore });
    dispatch(grade ? { type: 'checked', grade, score: moveScore } : { type: 'uncheckable' });
  }, [phase, available, thinking, cp, mate, puzzle, step, moves, dispatch]);

  const move = (uci: Uci) => {
    const moveScore = knownScore(puzzle, epd, uci, step);
    const grade = gradeTrainMove({ ...moveToGrade(puzzle, step, uci), moveScore });
    setUncheckable(!grade && !available);
    dispatch({ type: 'moved', uci, grade, score: moveScore });
  };

  return { start: puzzleStart(puzzle), uncheckable, move };
}

/** The position after `moves` from the puzzle's. */
export function positionAfter(epd: Epd, moves: readonly string[]): Epd {
  return playLine([...moves] as Uci[], epd)?.at(-1)?.epdAfter ?? epd;
}

function moveToGrade(puzzle: TrainPuzzle, step: number, uci: string): MoveToGrade {
  return {
    kind: puzzle.kind,
    side: puzzle.mySide,
    uci,
    solutionUci: puzzle.solution[2 * step] ?? '',
    repertoireUcis: puzzle.repertoireUcis,
    bestScore: puzzle.bestScores[step],
  };
}

/** The score of a move known without searching: sent with the puzzle, or decided by the rules. */
function knownScore(puzzle: TrainPuzzle, epd: Epd, uci: Uci, step: number): Score | undefined {
  const sent = step === 0 ? puzzle.knownMoves.find((known) => known.uci === uci)?.score : undefined;
  return sent ?? finishedScore(epd, uci, puzzle.mySide);
}

function finishedScore(epd: Epd, uci: Uci, side: Side): Score | undefined {
  const played = playUci(epd, uci);
  if (!played || legalUcis(played.epdAfter).length > 0) return undefined;
  if (!played.san.endsWith('#')) return { cp: 0 };
  return { cp: side === 'white' ? CHECKMATE_CP : -CHECKMATE_CP };
}
