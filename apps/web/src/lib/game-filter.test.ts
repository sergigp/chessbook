import { describe, expect, it } from 'vitest';
import { aGameListItem } from '../test-support/factories';
import { countGames, filterGames, parseGameFilter } from './game-filter';

const MISTAKE = aGameListItem({ gameId: 'm' });
const GAP = aGameListItem({ gameId: 'g', mySide: 'black', offBook: { kind: 'gap', repertoireId: 'r', ply: 1 } });
const CLEAN = aGameListItem({ gameId: 'c', mySide: 'black', offBook: undefined });

describe('game filter', () => {
  it('should parse the filter and side', () => {
    expect(parseGameFilter(new URLSearchParams('filter=gap&side=black'))).toEqual({ kind: 'gap', side: 'black' });
  });

  it('should ignore unknown values', () => {
    expect(parseGameFilter(new URLSearchParams('filter=nope&side=red'))).toEqual({
      kind: undefined,
      side: undefined,
    });
  });

  it('should combine kind and side', () => {
    expect([
      filterGames([MISTAKE, GAP, CLEAN], { kind: 'gap', side: 'black' }),
      filterGames([MISTAKE, GAP, CLEAN], { kind: 'gap', side: 'white' }),
      filterGames([MISTAKE, GAP, CLEAN], { side: 'black' }),
    ]).toEqual([[GAP], [], [GAP, CLEAN]]);
  });

  it('should count kinds over every game', () => {
    expect(countGames([MISTAKE, GAP, CLEAN])).toEqual({ all: 3, mistake: 1, gap: 1 });
  });
});
