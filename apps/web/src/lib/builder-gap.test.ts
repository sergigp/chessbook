import { describe, expect, it } from 'vitest';
import { autofillTarget, gapCallout, positionNeed } from './builder-gap';

describe('positionNeed', () => {
  it('should need a move when reached at least as often as the threshold or when either is unknown', () => {
    expect([
      positionNeed(0.02, 0.01, 0, 10),
      positionNeed(0.01, 0.01, 0, 10),
      positionNeed(0.005, 0.01, 0, 10),
      positionNeed(undefined, 0.01, 0, 10),
      positionNeed(0.005, undefined, 0, 10),
    ]).toEqual(['needed', 'needed', 'rare', 'needed', 'needed']);
  });
});

describe('positionNeed past the line depth', () => {
  it('should say past depth at twice the depth', () => {
    expect([positionNeed(1, 0.01, 3, 2), positionNeed(1, 0.01, 4, 2), positionNeed(0.001, 0.01, 5, 2)]).toEqual([
      'needed',
      'past-depth',
      'past-depth',
    ]);
  });
});

describe('gapCallout', () => {
  it('should describe a position past the line depth', () => {
    expect(gapCallout('past-depth', 2)).toEqual({
      title: 'No move saved here',
      text: 'This position is past your line depth (move 2), so it is optional.',
      autofill: false,
    });
  });

  it('should offer autofill only for a needed position', () => {
    expect([gapCallout('needed', 10), gapCallout('rare', 10)]).toEqual([
      {
        title: 'This position is a gap',
        text: 'Choose a move below, play one on the board, or let autofill pick one for you.',
        autofill: true,
      },
      {
        title: 'No move saved here',
        text: 'This position is rare at your coverage depth, so it is optional.',
        autofill: false,
      },
    ]);
  });
});

describe('autofillTarget', () => {
  it('should name the line autofill starts after', () => {
    expect([autofillTarget(['e4', 'e5']), autofillTarget([])]).toEqual(['after 1.e4 e5', 'from the start']);
  });
});
