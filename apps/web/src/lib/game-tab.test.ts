import { describe, expect, it } from 'vitest';
import { gameTabOf } from './game-tab';

describe('gameTabOf', () => {
  it('should parse a known tab and default to review', () => {
    expect(['moves', 'coach', 'nope', null].map(gameTabOf)).toEqual(['moves', 'coach', 'review', 'review']);
  });
});
