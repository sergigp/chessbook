import { describe, expect, it } from 'vitest';
import { figurineSan } from './figurine-san';

describe('figurine SAN', () => {
  it("should replace the piece letter with the side's icon", () => {
    expect([figurineSan('Nf3', 'white'), figurineSan('Nf3', 'black'), figurineSan('Qxd8+', 'black')]).toEqual([
      '♘f3',
      '♞f3',
      '♛xd8+',
    ]);
  });

  it('should leave pawn moves and castling unchanged', () => {
    expect(['e4', 'exd5', 'e8=Q', 'O-O', 'O-O-O'].map((san) => figurineSan(san, 'white'))).toEqual([
      'e4',
      'exd5',
      'e8=Q',
      'O-O',
      'O-O-O',
    ]);
  });
});
