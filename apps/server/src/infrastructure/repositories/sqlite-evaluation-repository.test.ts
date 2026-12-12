import { describe, expect, it } from 'vitest';
import { Epd, START_EPD } from '@chessbook/domain/chess/epd';
import { Evaluation } from '@chessbook/domain/explorer/evaluation';
import { fixedClock } from '../shared/clock';
import { testDatabase } from '../shared/test-database';
import { createSqliteEvaluationRepository } from './sqlite-evaluation-repository';

describe('sqlite evaluation repository', () => {
  it('should replace the stored evaluation of a position', async () => {
    const db = await testDatabase();
    const evaluations = createSqliteEvaluationRepository(db, fixedClock('2026-11-30T12:00:00.000Z'));
    await evaluations.save(START_EPD, Evaluation.parse({ cp: 20, depth: 30, bestUci: 'e2e4', source: 'cloud' }));

    await evaluations.save(START_EPD, Evaluation.parse({ mate: 3, depth: 12, source: 'browser' }));

    expect(await evaluations.find(START_EPD)).toEqual({ mate: 3, depth: 12, source: 'browser' });
  });

  it('should find the evaluations of many positions at once', async () => {
    const db = await testDatabase();
    const evaluations = createSqliteEvaluationRepository(db, fixedClock('2026-11-30T12:00:00.000Z'));
    // more distinct positions than one query chunk: every way of filling a rank with up to eleven bits of pawns
    const epds = Array.from({ length: 1201 }, (_, n) =>
      Epd.parse(`${rank(n >> 8)}/${rank(n & 255)}/8/8/8/8/8/K6k w - -`),
    );
    const stored = Evaluation.parse({ cp: 10, depth: 12, source: 'browser' });
    for (const epd of epds.slice(0, 1200)) await evaluations.save(epd, stored);

    const found = await evaluations.findMany(epds);

    expect([...found.keys()].toSorted()).toEqual(epds.slice(0, 1200).toSorted());
  });

  it('should find nothing for a position never evaluated', async () => {
    const db = await testDatabase();
    const evaluations = createSqliteEvaluationRepository(db, fixedClock('2026-11-30T12:00:00.000Z'));

    expect(await evaluations.find(START_EPD)).toBeUndefined();
  });
});

/** A FEN rank with a pawn on each file whose bit is set. */
function rank(bits: number): string {
  return Array.from({ length: 8 }, (_, file) => ((bits >> file) & 1 ? 'P' : '1'))
    .join('')
    .replace(/1+/g, (empty) => String(empty.length));
}
