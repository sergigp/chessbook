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

  it('should give every piece its icon for each side', () => {
    const sans = ['Kd2', 'Qd2', 'Rd2', 'Bd2', 'Nd2'];

    expect([sans.map((san) => figurineSan(san, 'white')), sans.map((san) => figurineSan(san, 'black'))]).toEqual([
      ['♔d2', '♕d2', '♖d2', '♗d2', '♘d2'],
      ['♚d2', '♛d2', '♜d2', '♝d2', '♞d2'],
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
