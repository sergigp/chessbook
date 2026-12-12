import { Epd } from '@chessbook/domain/chess/epd';
import { legalUcis, type PlayedMove } from '@chessbook/domain/chess/position';
import type { Side } from '@chessbook/domain/chess/side';
import {
  BLUNDER_MIN_DROP,
  DECIDED_HIGH,
  DECIDED_LOW,
  MISSED_CHANCE_MIN_DROP,
  MISSED_CHANCE_MIN_GAIN,
  ORDINARY_MAX_LOSS,
  ORDINARY_MIN_PLY,
  ORDINARY_PER_GAME,
  ORDINARY_SPACING,
} from '@chessbook/domain/train/train-thresholds';
import { winChance } from '@chessbook/domain/train/win-chance';
import type { Score } from '@chessbook/domain/chess/score';
import { TrainPuzzleKind } from '@chessbook/domain/train/train-puzzle-kind';
import { z } from 'zod';
import type { Game } from '../games/game';
import { GameId } from '../games/game-id';

export const TrainCandidate = z.object({
  epd: Epd,
  kind: TrainPuzzleKind,
  gameId: GameId,
  /** index of my move in the game's plies, so also the number of moves before the position */
  ply: z.number().int().min(0),
});
export type TrainCandidate = z.infer<typeof TrainCandidate>;

/** Blunders, missed chances and picked ordinary positions of my moves, by the thresholds of `train-thresholds.ts`. */
export function engineCandidates(
  game: Game,
  plies: readonly PlayedMove[],
  scores: readonly (Score | undefined)[],
): TrainCandidate[] {
  const moves = plies.flatMap((move, ply) => {
    const assessed = move.side === game.mySide ? assess(game.mySide, scores, ply) : undefined;
    return assessed ? [{ ...assessed, move, ply }] : [];
  });
  const mistakes = moves.flatMap(({ kind, ply, move }) =>
    kind === 'ordinary' || kind === 'none' ? [] : [candidate(game, move, kind, ply)],
  );
  const ordinary = spaced(moves.filter(({ kind, ply }) => kind === 'ordinary' && isWorthAsking(plies, ply))).map(
    ({ move, ply }) => candidate(game, move, 'ordinary', ply),
  );
  return [...mistakes, ...ordinary].toSorted((a, b) => a.ply - b.ply);
}

/** The game's opening deviation (review kind `mistake`), if any. */
export function openingCandidate(game: Game, plies: readonly PlayedMove[]): TrainCandidate | undefined {
  const ply = game.review?.kind === 'mistake' ? game.review.ply : undefined;
  const move = ply === undefined ? undefined : plies[ply];
  return move && ply !== undefined ? candidate(game, move, 'opening', ply) : undefined;
}

function candidate(game: Game, move: PlayedMove, kind: TrainPuzzleKind, ply: number): TrainCandidate {
  return { epd: move.epdBefore, kind, gameId: game.id, ply };
}

/** What my move at `ply` was; undefined when unscored or the position was already decided. */
function assess(
  side: Side,
  scores: readonly (Score | undefined)[],
  ply: number,
): { readonly kind: 'blunder' | 'missed-chance' | 'ordinary' | 'none' } | undefined {
  const [previous, before, after] = [scores[ply - 1], scores[ply], scores[ply + 1]].map(
    (score) => score && winChance(score, side),
  );
  if (before === undefined || after === undefined || isDecided(before, after)) return undefined;
  const drop = before - after;
  const gain = previous === undefined ? 0 : before - previous;
  if (gain >= MISSED_CHANCE_MIN_GAIN && drop >= MISSED_CHANCE_MIN_DROP) return { kind: 'missed-chance' };
  if (drop >= BLUNDER_MIN_DROP) return { kind: 'blunder' };
  return { kind: drop < ORDINARY_MAX_LOSS ? 'ordinary' : 'none' };
}

function isDecided(before: number, after: number): boolean {
  return (before >= DECIDED_HIGH && after >= DECIDED_HIGH) || (before <= DECIDED_LOW && after <= DECIDED_LOW);
}

/** Not too early, not a forced move and not a recapture. */
function isWorthAsking(plies: readonly PlayedMove[], ply: number): boolean {
  const move = plies[ply];
  if (!move || ply < ORDINARY_MIN_PLY) return false;
  return legalUcis(move.epdBefore).length > 1 && !isRecapture(plies[ply - 1], move);
}

function isRecapture(previous: PlayedMove | undefined, move: PlayedMove): boolean {
  if (!previous) return false;
  const square = (uci: string) => uci.slice(2, 4);
  return previous.san.includes('x') && move.san.includes('x') && square(previous.uci) === square(move.uci);
}

/** The first one, then the next at least ORDINARY_SPACING plies later, up to ORDINARY_PER_GAME. */
function spaced<T extends { readonly ply: number }>(moves: readonly T[]): T[] {
  return moves
    .reduce<T[]>((picked, move) => {
      const last = picked.at(-1);
      return !last || move.ply - last.ply >= ORDINARY_SPACING ? [...picked, move] : picked;
    }, [])
    .slice(0, ORDINARY_PER_GAME);
}
