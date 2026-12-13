import { describe, expect, it } from 'vitest';
import { legacyUrl } from './legacy-url';

describe('legacyUrl', () => {
  it('should map each old repertoire page', () => {
    expect([
      legacyUrl('/repertoires/r1', ''),
      legacyUrl('/repertoires/r1/build', '?line=e2e4'),
      legacyUrl('/repertoires/r1/browse', ''),
      legacyUrl('/repertoires/r1/settings', ''),
      legacyUrl('/repertoires/r1/import', ''),
    ]).toEqual([
      '/openings/r1',
      '/openings/r1/build?line=e2e4',
      '/openings/r1/tree',
      '/openings/r1/settings',
      '/openings/r1/import',
    ]);
  });

  it('should map the tree with and without a repertoire', () => {
    expect([legacyUrl('/tree', '?repertoire=r1&line=e2e4,c7c5'), legacyUrl('/tree', '')]).toEqual([
      '/openings/r1/tree?line=e2e4,c7c5',
      '/openings',
    ]);
  });

  it('should map practice with and without a repertoire keeping its options', () => {
    expect([
      legacyUrl('/practice', '?repertoireId=r1&mode=individual&session=s1'),
      legacyUrl('/practice', '?all=true'),
      legacyUrl('/practice', ''),
    ]).toEqual([
      '/openings/r1/practice?mode=individual&session=s1',
      '/openings/practice?all=true',
      '/openings/practice',
    ]);
  });

  it('should map train', () => {
    expect(legacyUrl('/train', '')).toEqual('/games/train');
  });
});
