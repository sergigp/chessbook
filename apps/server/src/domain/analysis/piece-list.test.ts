import { describe, expect, it } from 'vitest';
import { Epd } from '@chessbook/domain/chess/epd';
import { pieceList } from './piece-list';

describe('piece list', () => {
  it('should name every piece by square, a1 to h8', () => {
    expect(pieceList(Epd.parse('6k1/5ppp/8/8/8/8/8/R5K1 w - -'))).toBe(
      'White to move.\nWhite: rook a1, king g1\nBlack: pawn f7, pawn g7, pawn h7, king g8',
    );
  });

  it('should say when Black is to move', () => {
    expect(pieceList(Epd.parse('4k3/8/8/8/8/8/8/4K3 b - -')).split('\n')[0]).toBe('Black to move.');
  });
});
