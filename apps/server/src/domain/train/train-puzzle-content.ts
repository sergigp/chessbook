import type { ScoredMove } from '@chessbook/domain/train/scored-move';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';
import { opponentOf } from '../games/game';
import type { TrainPosition } from './train-catalog';

/** What the browser needs to present and grade a training position. */
export function toTrainPuzzle(
  { candidate, game, plies, line, repertoireUcis }: TrainPosition,
  knownMoves: readonly ScoredMove[],
): TrainPuzzle[] {
  const played = plies[candidate.ply];
  const solution = candidate.kind === 'opening' ? repertoireUcis : (line?.moves ?? []);
  if (!played || solution.length === 0) return [];
  const opponent = opponentOf(game);
  return [
    {
      id: candidate.epd,
      kind: candidate.kind,
      game: {
        id: game.id,
        source: game.source,
        url: game.url,
        playedAt: game.playedAt,
        timeClass: game.timeClass,
        opponentName: opponent.name,
        opponentRating: opponent.rating,
      },
      mySide: game.mySide,
      line: plies.slice(0, candidate.ply).map((move) => move.uci),
      playedUci: played.uci,
      playedSan: played.san,
      solution: candidate.kind === 'opening' ? solution.slice(0, 1) : [...solution],
      bestScores: candidate.kind === 'opening' ? [] : [...(line?.scores ?? [])],
      repertoireUcis: [...repertoireUcis],
      knownMoves: [...knownMoves],
    },
  ];
}
