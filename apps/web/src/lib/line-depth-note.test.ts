import { describe, expect, it } from 'vitest';
import { lineDepthNote } from './line-depth-note';

describe('lineDepthNote', () => {
  it('should name the last move', () => {
    expect(lineDepthNote(10)).toEqual(', up to move 10');
  });

  it('should say nothing for no limit', () => {
    expect(lineDepthNote(60)).toEqual('');
  });
});
