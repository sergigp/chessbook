import { START_EPD, type Epd } from '@chessbook/domain/chess/epd';
import type { PlayedMove } from '@chessbook/domain/chess/position';
import type { Score } from '@chessbook/domain/chess/score';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';
import { CHECKMATE_CP } from '@chessbook/domain/train/win-chance';
import { Chess } from 'chessops/chess';
import { parseFen } from 'chessops/fen';

/**
 * Score of every position of a game, index 0 = start: stored evaluation, else `%eval`, else the rules for a finished
 * position.
 */
export function positionScores(
  plies: readonly PlayedMove[],
  annotations: ReadonlyMap<number, Score>,
  evaluations: ReadonlyMap<Epd, Evaluation>,
): (Score | undefined)[] {
  return positionsOf(plies).map((epd, index) => {
    const evaluation = evaluations.get(epd);
    return (evaluation && toScore(evaluation)) ?? annotations.get(index) ?? terminalScore(epd);
  });
}

/** The start position and the position after every ply. */
export function positionsOf(plies: readonly PlayedMove[]): Epd[] {
  return [START_EPD, ...plies.map((ply) => ply.epdAfter)];
}

export function terminalScore(epd: Epd): Score | undefined {
  const setup = parseFen(`${epd} 0 1`);
  const position = setup.isOk ? Chess.fromSetup(setup.value) : undefined;
  if (!position?.isOk) return undefined;
  const chess = position.value;
  if (chess.isCheckmate()) return { cp: chess.turn === 'white' ? -CHECKMATE_CP : CHECKMATE_CP };
  return chess.isStalemate() || chess.isInsufficientMaterial() ? { cp: 0 } : undefined;
}

export function toScore({ cp, mate }: Pick<Evaluation, 'cp' | 'mate'>): Score | undefined {
  if (mate !== undefined) return { mate };
  return cp === undefined ? undefined : { cp };
}
