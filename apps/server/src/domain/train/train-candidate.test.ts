import { describe, expect, it } from 'vitest';
import { Epd } from '@chessbook/domain/chess/epd';
import { playUci } from '@chessbook/domain/chess/position';
import type { Score } from '@chessbook/domain/chess/score';
import { pliesOf } from '../games/game-plies';
import { aGame } from '../../infrastructure/testing/game-builder';
import { engineCandidates, openingCandidate } from './train-candidate';

/** 40 quiet knight plies: shuffles the king knights back and forth. */
const SHUFFLE = Array.from({ length: 10 }, (_, n) => `${2 * n + 1}. Nf3 Nf6 ${2 * n + 2}. Ng1 Ng8`).join(' ');

describe('engineCandidates', () => {
  it('should detect a blunder', () => {
    expect(kinds('1. e4 e5 *', [0, -200, -200])).toEqual([['blunder', 0]]);
  });

  it('should ignore a small drop', () => {
    expect(kinds('1. e4 e5 *', [0, -100, -100])).toEqual([]);
  });

  it('should detect a missed chance rather than a blunder', () => {
    expect(kinds('1. e4 e5 2. Nf3 *', [0, 0, 400, 0])).toEqual([['missed-chance', 2]]);
  });

  it('should ignore a decided position', () => {
    expect(kinds('1. e4 *', [1000, 650])).toEqual([]);
  });

  it('should keep a drop out of the decided range', () => {
    expect(kinds('1. e4 *', [800, 110])).toEqual([['blunder', 0]]);
  });

  it('should ignore ordinary positions of a decided game', () => {
    expect([kinds(SHUFFLE, flat(41, 1000)), kinds(SHUFFLE, flat(41, -1000))]).toEqual([[], []]);
  });

  it('should keep an ordinary position entering or leaving the decided range', () => {
    // win chance 87.9 -> 91.6, 12.1 -> 8.4 and 8.4 -> 12.1
    const crossing = (before: number, after: number) => flat(41).with(16, before).with(17, after);

    expect([
      kinds(SHUFFLE, crossing(540, 650)),
      kinds(SHUFFLE, crossing(-540, -650)),
      kinds(SHUFFLE, crossing(-650, -540)),
    ]).toEqual(
      Array.from({ length: 3 }, () => [
        ['ordinary', 16],
        ['ordinary', 26],
      ]),
    );
  });

  it('should not count a punished blunder as a missed chance', () => {
    expect(kinds('1. e4 e5 2. Nf3 *', [0, 0, 400, 380])).toEqual([]);
  });

  it("should ignore the opponent's moves", () => {
    expect(kinds('1. e4 e5 *', [0, 0, -200])).toEqual([]);
  });

  it('should list the positions in game order', () => {
    expect(kinds(SHUFFLE, flat(41).with(31, -300))).toEqual([
      ['ordinary', 16],
      ['ordinary', 26],
      ['blunder', 30],
    ]);
  });

  it('should pick two spaced ordinary positions', () => {
    expect(kinds(SHUFFLE, flat(41))).toEqual([
      ['ordinary', 16],
      ['ordinary', 26],
    ]);
  });

  it('should not pick a move that lost win chance as ordinary', () => {
    expect(kinds(SHUFFLE, flat(41).with(17, -100))).toEqual([
      ['ordinary', 18],
      ['ordinary', 28],
    ]);
  });

  it('should skip a recapture', () => {
    const quiet = Array.from({ length: 3 }, (_, n) => `${2 * n + 1}. Nf3 Nf6 ${2 * n + 2}. Ng1 Ng8`).join(' ');
    const pgn = `${quiet} 7. Nc3 d5 8. e4 dxe4 9. Nxe4 *`;

    expect(kinds(pgn, flat(18))).toEqual([]);
  });

  it("should keep a capture on another square than the opponent's capture", () => {
    const quiet = Array.from({ length: 3 }, (_, n) => `${2 * n + 1}. Nf3 Nf6 ${2 * n + 2}. Ng1 Ng8`).join(' ');

    expect(kinds(`${quiet} 7. e4 d5 8. Qh5 dxe4 9. Qxh7 *`, flat(18))).toEqual([['ordinary', 16]]);
  });

  it('should keep a capture of a piece that just moved', () => {
    const quiet = Array.from({ length: 3 }, (_, n) => `${2 * n + 1}. Nf3 Nf6 ${2 * n + 2}. Ng1 Ng8`).join(' ');

    expect(kinds(`${quiet} 7. e4 Nc6 8. Nf3 Nd4 9. Nxd4 *`, flat(18))).toEqual([['ordinary', 16]]);
  });

  it('should skip a position with a single legal move', () => {
    // the white king can only take the queen next to it
    const forced = playUci(Epd.parse('7k/8/8/8/8/8/1q6/K7 w - -'), 'a1b2');
    const plies = [...pliesOf(SHUFFLE).slice(0, 16), ...(forced ? [forced] : [])];

    expect({ plies: plies.length, candidates: engineCandidates(aGame(), plies, scoresOf(flat(18))) }).toEqual({
      plies: 17,
      candidates: [],
    });
  });

  it('should skip ordinary positions before ply sixteen', () => {
    expect(kinds('1. e4 e5 2. Nf3 *', flat(4))).toEqual([]);
  });
});

describe('openingCandidate', () => {
  it('should find the opening deviation of a reviewed game', () => {
    const game = aGame({
      pgn: '1. e4 e5 2. Bc4 *',
      review: { repertoireId: 'white', kind: 'mistake', ply: 2, expectedUci: 'g1f3' },
    });
    const plies = pliesOf(game.pgn);

    expect(openingCandidate(game, plies)).toEqual({
      epd: plies[2]?.epdBefore,
      kind: 'opening',
      gameId: game.id,
      ply: 2,
    });
  });
});

function flat(length: number, cp = 0): number[] {
  return Array.from({ length }, () => cp);
}

function kinds(pgn: string, cps: readonly number[]) {
  return engineCandidates(aGame(), pliesOf(pgn), scoresOf(cps)).map(({ kind, ply }) => [kind, ply]);
}

function scoresOf(cps: readonly number[]): Score[] {
  return cps.map((cp) => ({ cp }));
}
