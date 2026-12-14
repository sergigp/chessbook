import { describe, expect, it } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { aGameAnalysis } from '../test-support/factories';
import { attemptedMoment } from './practice-attempt';

const MOVES = ['e2e4', 'e7e5', 'f1c4'] as Uci[];
const FLAGGED = aGameAnalysis().result!.flagged;
const OPEN = { ply: 2, variationPly: 0, selected: 2 };

describe('attemptedMoment', () => {
  it('should attempt the open moment from its position', () => {
    expect(attemptedMoment(OPEN, MOVES, ['g1f3' as Uci], FLAGGED, new Set())).toEqual(FLAGGED[0]);
  });

  it('should skip the game move, other positions and attempted moments', () => {
    const played = ['g1f3' as Uci];

    expect([
      attemptedMoment(OPEN, MOVES, ['f1c4' as Uci], FLAGGED, new Set()),
      attemptedMoment({ ...OPEN, ply: 1 }, MOVES, played, FLAGGED, new Set()),
      attemptedMoment({ ...OPEN, variationPly: 1 }, MOVES, played, FLAGGED, new Set()),
      attemptedMoment({ ply: 2, variationPly: 0 }, MOVES, played, FLAGGED, new Set()),
      attemptedMoment(OPEN, MOVES, played, FLAGGED, new Set([2])),
    ]).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });
});
