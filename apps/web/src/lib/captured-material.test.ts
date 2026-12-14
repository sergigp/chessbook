import { describe, expect, it } from 'vitest';
import type { Epd } from '@chessbook/domain/chess/epd';
import { capturedMaterial } from './captured-material';

const NONE = { captured: [], lead: 0 };

describe('capturedMaterial', () => {
  it('should list captured pieces pawns first', () => {
    const epd = 'r1bqkbnr/1ppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -' as Epd;

    expect(capturedMaterial(epd)).toEqual({ white: { captured: ['pawn', 'knight'], lead: 4 }, black: NONE });
  });

  it('should give the lead to the side ahead only', () => {
    const epd = 'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq -' as Epd;

    expect(capturedMaterial(epd)).toEqual({ white: { captured: ['pawn'], lead: 1 }, black: NONE });
  });

  it('should ignore promoted pieces beyond the starting set', () => {
    const epd = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPP1/RNBQKBNQ w Qkq -' as Epd;

    expect(capturedMaterial(epd)).toEqual({
      white: { captured: [], lead: 3 },
      black: { captured: ['pawn', 'rook'], lead: 0 },
    });
  });
});
