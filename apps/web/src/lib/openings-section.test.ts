import { describe, expect, it } from 'vitest';
import { switchRepertoireTarget } from './openings-section';

describe('switchRepertoireTarget', () => {
  it('should keep the section when switching', () => {
    expect((['overview', 'build', 'practice', 'tree'] as const).map((s) => switchRepertoireTarget(s, 'b1'))).toEqual([
      '/openings/b1',
      '/openings/b1/build',
      '/openings/b1/practice',
      '/openings/b1/tree',
    ]);
  });

  it('should open the overview from settings and import', () => {
    expect((['settings', 'import'] as const).map((s) => switchRepertoireTarget(s, 'b1'))).toEqual([
      '/openings/b1',
      '/openings/b1',
    ]);
  });
});
