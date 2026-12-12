import type { Epd } from '@chessbook/domain/chess/epd';
import type { PlayedMove } from '@chessbook/domain/chess/position';
import type { Score } from '@chessbook/domain/chess/score';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';

/**
 * Score of every position of a game, index 0 = start: stored evaluation, else `%eval`, else the rules for a finished
 * position.
 */
export function positionScores(
  _plies: readonly PlayedMove[],
  _annotations: ReadonlyMap<number, Score>,
  _evaluations: ReadonlyMap<Epd, Evaluation>,
): (Score | undefined)[] {
  return [];
}

export function terminalScore(_epd: Epd): Score | undefined {
  return undefined;
}
