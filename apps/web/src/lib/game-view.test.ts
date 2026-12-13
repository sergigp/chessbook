import { describe, expect, it } from 'vitest';
import { aGameListItem } from '../test-support/factories';
import { gameView } from './game-view';

describe('gameView', () => {
  it('should start before a mistake with both arrows', () => {
    expect(gameView(aGameListItem())).toEqual({
      startPly: 2,
      arrows: [
        { from: 'f1', to: 'c4', tone: 'played' },
        { from: 'g1', to: 'f3', tone: 'expected' },
      ],
      repertoireId: 'rep-white',
      practiceLine: ['e2e4', 'e7e5'],
    });
  });

  it('should start after a gap with a build line', () => {
    expect(gameView(aGameListItem({ offBook: { kind: 'gap', repertoireId: 'r', ply: 1 } }))).toEqual({
      startPly: 2,
      arrows: [],
      repertoireId: 'r',
      buildLine: ['e2e4', 'e7e5'],
    });
  });

  it('should start at the end of a game in book', () => {
    expect(gameView(aGameListItem({ offBook: { kind: 'in-book', repertoireId: 'r' } }))).toEqual({
      startPly: 3,
      arrows: [],
      repertoireId: 'r',
    });
  });
});
