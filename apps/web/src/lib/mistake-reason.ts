import type { Epd } from '@chessbook/domain/chess/epd';
import type { Score } from '@chessbook/domain/chess/score';
import type { Side } from '@chessbook/domain/chess/side';
import {
  materialAfterLine,
  materialBalance,
  materialCount,
  type MaterialCount,
  type PieceRole,
} from './material-balance';

export type LostPiece = 'queen' | 'rook' | 'knight' | 'bishop' | 'exchange' | 'pawn' | 'two pawns' | 'material';

export type MistakeReason =
  | { readonly kind: 'allows-mate'; readonly moves: number }
  | { readonly kind: 'missed-mate'; readonly moves: number }
  | { readonly kind: 'loses'; readonly piece: LostPiece }
  | { readonly kind: 'missed-win'; readonly piece: LostPiece };

export interface MistakeReasonInput {
  readonly side: Side;
  /** the position before my move */
  readonly epd: Epd;
  readonly moveUci: string;
  /** engine score (White's view) of the position after my move */
  readonly refutationScore: Score | undefined;
  /** engine line from the position after my move */
  readonly refutation: readonly string[];
  /** the step's best score (White's view) */
  readonly bestScore: Score | undefined;
  /** engine line from the position before my move, starting with the best move */
  readonly bestLine: readonly string[];
}

const PIECE_PHRASES: Readonly<Record<LostPiece, string>> = {
  queen: 'the queen',
  rook: 'a rook',
  knight: 'a knight',
  bishop: 'a bishop',
  exchange: 'the exchange',
  pawn: 'a pawn',
  'two pawns': 'two pawns',
  material: 'material',
};

/** The first rule that holds: allows mate, missed mate, loses material, missed winning material; undefined if none. */
export function mistakeReason(input: MistakeReasonInput): MistakeReason | undefined {
  const { side, epd, moveUci, refutationScore, refutation, bestScore, bestLine } = input;
  const opponent = side === 'white' ? 'black' : 'white';
  const allowed = mateFor(refutationScore, opponent);
  if (allowed !== undefined) return { kind: 'allows-mate', moves: allowed };
  const missed = mateFor(bestScore, side);
  if (missed !== undefined) return { kind: 'missed-mate', moves: missed };

  const before = materialCount(epd);
  const balance = materialBalance(before, side);
  const mine = materialAfterLine(epd, [moveUci, ...refutation]);
  if (!mine) return undefined;
  const loss = balance - materialBalance(mine, side);
  if (loss >= 1) return { kind: 'loses', piece: lostPiece(before, mine, side, loss) };
  const best = materialAfterLine(epd, bestLine);
  if (!best) return undefined;
  const gain = materialBalance(best, side) - balance;
  // only material my own line does not win too
  if (gain < 1 || gain <= -loss) return undefined;
  return { kind: 'missed-win', piece: lostPiece(before, best, opponent, gain) };
}

/** `Allows mate in 2`, `Missed mate in 3`, `Loses a knight`, `Missed winning the exchange`… */
export function mistakeReasonText(reason: MistakeReason): string {
  switch (reason.kind) {
    case 'allows-mate':
      return `Allows mate in ${reason.moves}`;
    case 'missed-mate':
      return `Missed mate in ${reason.moves}`;
    case 'loses':
      return `Loses ${PIECE_PHRASES[reason.piece]}`;
    case 'missed-win':
      return `Missed winning ${PIECE_PHRASES[reason.piece]}`;
    default: {
      const never: never = reason;
      return never;
    }
  }
}

/** Moves to the mate if `score` (White's view) is one `side` gives. */
function mateFor(score: Score | undefined, side: Side): number | undefined {
  if (!score || !('mate' in score) || score.mate === undefined) return undefined;
  const mates = side === 'white' ? score.mate > 0 : score.mate < 0;
  return mates ? Math.abs(score.mate) : undefined;
}

/** What names `side`'s loss of `points` between two counts, compared with the other side's losses. */
function lostPiece(before: MaterialCount, after: MaterialCount, side: Side, points: number): LostPiece {
  const other = side === 'white' ? 'black' : 'white';
  // a promotion adds pieces: it is not a negative loss
  const lost = (of: Side, role: PieceRole) => Math.max(0, before[of][role] - after[of][role]);
  const net = (role: PieceRole) => lost(side, role) - lost(other, role);
  if (points >= 9 && net('queen') >= 1) return 'queen';
  if (points >= 5 && net('rook') >= 1) return 'rook';
  if (points >= 3 && net('knight') >= 1) return 'knight';
  if (points >= 3 && net('bishop') >= 1) return 'bishop';
  if (points === 2 && net('rook') >= 1 && (net('knight') <= -1 || net('bishop') <= -1)) return 'exchange';
  if (points <= 2 && net('pawn') >= points) return points === 1 ? 'pawn' : 'two pawns';
  return 'material';
}
