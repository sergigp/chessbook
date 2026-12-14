import type { MoveClassification } from '@chessbook/domain/games/move-classification';
import type { GameSourceName } from '@chessbook/domain/games/game-source';
import type { Settings } from '@chessbook/domain/settings/settings';
import type { Side } from '@chessbook/domain/chess/side';
import type { Game } from '../games/game';
import { round1 } from '@chessbook/domain/games/round1';

/** Win-% drops from which a move is an inaccuracy, a mistake and a blunder. */
export interface Thresholds {
  readonly inaccuracy: number;
  readonly mistake: number;
  readonly blunder: number;
}

export type Speed = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'correspondence' | 'unknown';

const BASE: Thresholds = { inaccuracy: 5, mistake: 10, blunder: 15 };
/** A move this close to the best is "best" even when it is not the engine's move. */
const BEST_EPSILON = 2;
/** Lichess ratings run higher than Chess.com/FIDE for the same player. */
const LICHESS_OFFSET = -200;
const SPEED_FACTORS: Readonly<Record<Speed, number>> = {
  bullet: 1.15,
  blitz: 1,
  rapid: 0.9,
  classical: 0.8,
  correspondence: 0.75,
  unknown: 1,
};

/** Thresholds for a player of `elo` (normalised, Chess.com-like scale) in a game of `speed`. */
export function thresholdsFor(elo: number | undefined, speed: Speed): Thresholds {
  const skill = elo === undefined ? 1 : Math.max(0.5, Math.min(1.4, 1.75 - 0.0005 * elo));
  const speedFactor = SPEED_FACTORS[speed];
  const scale = (value: number) => round1(round1(value * skill) * speedFactor);
  return { inaccuracy: scale(BASE.inaccuracy), mistake: scale(BASE.mistake), blunder: scale(BASE.blunder) };
}

/** Thresholds of each side of `game`: its player's rating (else mine from settings) and the game's speed. */
export function thresholdsBySide(
  game: Pick<Game, 'source' | 'timeClass' | 'whiteRating' | 'blackRating'>,
  settings: Settings,
): Readonly<Record<Side, Thresholds>> {
  const speed = speedOf(game.timeClass);
  const rating = (side: Side) => (side === 'white' ? game.whiteRating : game.blackRating);
  const of = (side: Side) => thresholdsFor(skillElo(game.source, rating(side), settings), speed);
  return { white: of('white'), black: of('black') };
}

/** Classifies a move by the drop of its player's win % (best available before minus after it). */
export function classify(
  winBefore: number,
  winAfter: number,
  isBest: boolean,
  thresholds: Thresholds,
): MoveClassification {
  const drop = winBefore - winAfter;
  if (drop >= thresholds.blunder) return 'blunder';
  if (drop >= thresholds.mistake) return 'mistake';
  if (drop >= thresholds.inaccuracy) return 'inaccuracy';
  return isBest || drop <= BEST_EPSILON ? 'best' : 'good';
}

/** Speed bucket of a stored time class (Lichess speeds, Chess.com time classes). */
export function speedOf(timeClass: string): Speed {
  switch (timeClass.toLowerCase()) {
    case 'ultrabullet':
    case 'bullet':
      return 'bullet';
    case 'blitz':
      return 'blitz';
    case 'rapid':
      return 'rapid';
    case 'classical':
      return 'classical';
    case 'daily':
    case 'correspondence':
      return 'correspondence';
    default:
      return 'unknown';
  }
}

/** My rating in the game, else the settings rating, lowered for Lichess. */
export function skillElo(
  source: GameSourceName,
  myRating: number | undefined,
  settings: Pick<Settings, 'rating' | 'ratingSystem'>,
): number {
  if (myRating !== undefined) return myRating + (source === 'lichess' ? LICHESS_OFFSET : 0);
  return settings.rating + (settings.ratingSystem === 'lichess' ? LICHESS_OFFSET : 0);
}
