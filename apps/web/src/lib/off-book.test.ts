import { describe, expect, it } from 'vitest';
import { aGameListItem } from '../test-support/factories';
import { offBookText } from './off-book';

describe('offBookText', () => {
  it('should describe a mistake', () => {
    expect(offBookText(aGameListItem())).toBe('You played 2.Bc4, repertoire says Nf3');
  });

  it('should describe a gap', () => {
    const game = aGameListItem({ offBook: { kind: 'gap', repertoireId: 'r', ply: 1 } });

    expect(offBookText(game)).toBe('Opponent played 1…e5, no answer saved');
  });

  it('should describe a left game', () => {
    const game = aGameListItem({ offBook: { kind: 'left', repertoireId: 'r', ply: 2 } });

    expect(offBookText(game)).toBe('Left book at 2.Bc4');
  });

  it('should describe a game in book', () => {
    expect(offBookText(aGameListItem({ offBook: { kind: 'in-book', repertoireId: 'r' } }))).toBe('Stayed in book');
  });

  it('should describe a game without repertoire', () => {
    expect(offBookText(aGameListItem({ offBook: undefined }))).toBe('No White repertoire');
  });

  it('should number Black moves with an ellipsis', () => {
    const game = aGameListItem({
      offBook: { kind: 'mistake', repertoireId: 'r', ply: 1, expectedUci: 'g7g6', expectedSan: 'g6' },
    });

    expect(offBookText(game)).toBe('You played 1…e5, repertoire says g6');
  });
});
