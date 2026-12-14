import { describe, expect, it } from 'vitest';
import { aGameAnalysis } from '../test-support/factories';
import { keyMomentGroups, keyMoments, type KeyMoment } from './key-moments';

const RESULT = aGameAnalysis().result!;
const FLAG = RESULT.flagged[0]!;

describe('keyMoments', () => {
  it('should describe a key moment with evals and clock', () => {
    expect(keyMoments(RESULT, [{}, {}, { clock: 97, spent: 2 }])).toEqual([
      {
        flag: FLAG,
        glyph: '??',
        move: '2. Bc4',
        best: 'best Nf3',
        evals: '+0.4 → −2.5',
        clock: '1:37',
        played: 'You played it in 2s with 1:37 left.',
      },
    ]);
  });

  it('should fall back to the win drop', () => {
    const positions = RESULT.positions.slice(0, 3);

    expect(keyMoments({ ...RESULT, positions }, undefined)).toEqual([
      { flag: FLAG, glyph: '??', move: '2. Bc4', best: 'best Nf3', evals: '−25.0' },
    ]);
  });

  it('should leave out unknown clock parts', () => {
    const texts = [{ spent: 2 }, { clock: 97 }, {}].map((reading) => keyMoments(RESULT, [{}, {}, reading])[0]?.played);

    expect(texts).toEqual(['You played it in 2s.', 'You played it with 1:37 left.', undefined]);
  });
});

describe('keyMomentGroups', () => {
  it('should group moments by severity in game order', () => {
    const [first, second, third, fourth] = [
      moment(14, 'inaccuracy'),
      moment(22, 'blunder'),
      moment(38, 'mistake'),
      moment(60, 'blunder'),
    ];

    expect(keyMomentGroups([first, second, third, fourth])).toEqual([
      { classification: 'blunder', title: 'Blunders', moments: [second, fourth] },
      { classification: 'mistake', title: 'Mistakes', moments: [third] },
      { classification: 'inaccuracy', title: 'Inaccuracies', moments: [first] },
    ]);
  });

  it('should leave out empty groups', () => {
    const only = moment(14, 'inaccuracy');

    expect(keyMomentGroups([only])).toEqual([{ classification: 'inaccuracy', title: 'Inaccuracies', moments: [only] }]);
  });
});

function moment(ply: number, classification: 'inaccuracy' | 'mistake' | 'blunder'): KeyMoment {
  return { flag: { ...FLAG, ply, classification }, glyph: '?', move: `${ply}`, best: 'best Nf3', evals: '' };
}
