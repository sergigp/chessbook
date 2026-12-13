import { describe, expect, it } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { routes } from './routes';

describe('routes', () => {
  it('should build every route', () => {
    const line = ['e2e4', 'c7c5'] as Uci[];

    expect([
      routes.openings(),
      routes.openingsPractice(),
      routes.openingsPractice({ all: true }),
      routes.repertoire('r1'),
      routes.build('r1', ['e2e4', 'e7e5'] as Uci[]),
      routes.build('r1', []),
      routes.practice('r1', { all: true, line: ['e2e4'] as Uci[] }),
      routes.tree('r1', line),
      routes.tree('r1'),
      routes.repertoireSettings('r1'),
      routes.importInto('r1'),
      routes.games(),
      routes.games({ kind: 'gap', side: 'black' }),
      routes.train(),
      routes.game('lichess:abc'),
    ]).toEqual([
      '/openings',
      '/openings/practice',
      '/openings/practice?all=true',
      '/openings/r1',
      '/openings/r1/build?line=e2e4,e7e5',
      '/openings/r1/build',
      '/openings/r1/practice?all=true&line=e2e4',
      '/openings/r1/tree?line=e2e4,c7c5',
      '/openings/r1/tree',
      '/openings/r1/settings',
      '/openings/r1/import',
      '/games',
      '/games?filter=gap&side=black',
      '/games/train',
      '/games/lichess%3Aabc',
    ]);
  });
});
