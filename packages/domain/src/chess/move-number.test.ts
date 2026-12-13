import { describe, expect, it } from 'vitest';
import { moveNumberLabel } from './move-number';

describe('move number label', () => {
  it('should number White and Black moves', () => {
    expect([moveNumberLabel(0), moveNumberLabel(1), moveNumberLabel(19)]).toEqual(['1.', '1…', '10…']);
  });

  it('should mark Black moves with the given dots', () => {
    expect([moveNumberLabel(18, '...'), moveNumberLabel(19, '...')]).toEqual(['10.', '10...']);
  });
});
