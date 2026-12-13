import { Result } from 'better-result';
import { describe, expect, it } from 'vitest';
import { GameNotFound } from '../../domain/games/errors';
import { failureOf } from './failure-of';

describe('failure of', () => {
  it('should give the tag, message and fields of the error', () => {
    const failed = Result.err(new GameNotFound({ gameId: 'lichess:x', message: 'Game lichess:x not found' }));

    expect(failureOf(failed)).toEqual({
      _tag: 'GameNotFound',
      gameId: 'lichess:x',
      message: 'Game lichess:x not found',
    });
  });

  it('should give nothing for a success', () => {
    expect(failureOf(Result.ok(1))).toBeUndefined();
  });
});
