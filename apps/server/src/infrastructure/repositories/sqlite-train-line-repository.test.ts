import { describe, expect, it } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { fixedClock } from '../shared/clock';
import { testDatabase } from '../shared/test-database';
import { aTrainLine } from '../testing/train-line-builder';
import { createSqliteTrainLineRepository } from './sqlite-train-line-repository';

describe('sqlite train line repository', () => {
  it('should read back a stored line with its scores', async () => {
    const lines = createSqliteTrainLineRepository(await testDatabase(), fixedClock('2026-11-30T12:00:00.000Z'));
    const line = aTrainLine({ moves: ['e2e4', 'e7e5', 'g1f3'], scores: [{ cp: -30 }, { mate: -2 }] });

    await lines.save(line);

    expect([...(await lines.findMany([START_EPD])).values()]).toEqual([line]);
  });
});
