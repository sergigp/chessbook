import type { Epd } from '@chessbook/domain/chess/epd';
import type { Score } from '@chessbook/domain/chess/score';
import type { Side } from '@chessbook/domain/chess/side';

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

/** The first rule that holds: allows mate, missed mate, loses material, missed winning material; undefined if none. */
export function mistakeReason(input: MistakeReasonInput): MistakeReason | undefined {
  return undefined;
}

/** `Allows mate in 2`, `Missed mate in 3`, `Loses a knight`, `Missed winning the exchange`… */
export function mistakeReasonText(reason: MistakeReason): string {
  return '';
}
