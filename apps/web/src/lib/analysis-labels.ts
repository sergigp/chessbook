import { moveNumberLabel } from '@chessbook/domain/chess/move-number';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { MistakeFacts } from '@chessbook/domain/games/mistake-facts';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';
import type { PositionScore } from '@chessbook/domain/games/position-score';
import { round1 } from '@chessbook/domain/games/round1';
import { winDrop } from '@chessbook/domain/games/win-drop';
import { formatPawns } from './engine-score';

export const CLASSIFICATION_GLYPHS: Partial<Record<MoveClassification, string>> = {
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
};

const PHRASES: Readonly<Record<MoveClassification, string>> = {
  best: 'best',
  good: 'good',
  inaccuracy: 'an inaccuracy',
  mistake: 'a mistake',
  blunder: 'a blunder',
};

/** `best`, `good`, `an inaccuracy`, `a mistake`, `a blunder` */
export function classificationPhrase(classification: MoveClassification): string {
  return PHRASES[classification];
}

const PIECES: Record<string, string> = { K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight' };

/** Name of the piece a SAN move moves (castling moves the king). */
export function pieceOfSan(san: string): string {
  if (san.startsWith('O-O')) return 'King';
  return PIECES[san[0] ?? ''] ?? 'Pawn';
}

/**
 * `blunder +0.8 → −2.3`: the evaluation (White's point of view) before and after the move, from the analysis's
 * positions; `blunder −18.3`, the win-% drop, when either position has no score.
 */
export function flaggedLabel(flag: FlaggedMove, positions: readonly PositionScore[]): string {
  const before = positions[flag.ply]?.score;
  const after = positions[flag.ply + 1]?.score;
  if (!before || !after) return `${flag.classification} −${winDrop(flag).toFixed(1)}`;
  return `${flag.classification} ${formatPawns(before)} → ${formatPawns(after)}`;
}

/** `91%`, `91.5%` */
export function formatAccuracy(accuracy: number): string {
  return `${round1(accuracy)}%`;
}

export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** ` (the only good move)`, ` (clearly best)` after the best move, or nothing. */
export function criticalityNote(criticality: MistakeFacts['criticality']): string {
  switch (criticality) {
    case 'only-move':
      return ' (the only good move)';
    case 'clearly-best':
      return ' (clearly best)';
    case undefined:
      return '';
    default: {
      const never: never = criticality;
      return never;
    }
  }
}

/** `Nf3 (55%), d4 (52%)` */
export function alternativesLabel(alternatives: MistakeFacts['alternatives']): string {
  return alternatives.map((alternative) => `${alternative.san} (${alternative.winPercent}%)`).join(', ');
}

/** `10…O-O 11.Nf3 Nc6`: SAN moves numbered from the 0-based ply of the first one. */
export function numberedLine(sans: readonly string[], startPly: number): string {
  return sans
    .map((san, index) => {
      const ply = startPly + index;
      if (ply % 2 === 0) return `${moveNumberLabel(ply)}${san}`;
      return index === 0 ? `${moveNumberLabel(ply)}${san}` : san;
    })
    .join(' ');
}
