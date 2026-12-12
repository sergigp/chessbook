import { describe, expect, it } from 'vitest';
import { LineDepth } from '@chessbook/domain/settings/line-depth';
import { testDatabase } from '../shared/test-database';
import { aRepertoire } from '../testing/repertoire-builder';
import { createSqliteRepertoireRepository } from './sqlite-repertoire-repository';

describe('sqlite repertoire repository', () => {
  it('should read back a repertoire with its own line depth', async () => {
    const repertoires = createSqliteRepertoireRepository(await testDatabase());
    const repertoire = aRepertoire();
    await repertoires.insert({ ...repertoire, lineDepth: LineDepth.parse(7) });

    const own = await repertoires.findById(repertoire.id);
    await repertoires.save({ ...repertoire, lineDepth: undefined });

    expect([own, await repertoires.findById(repertoire.id)]).toEqual([{ ...repertoire, lineDepth: 7 }, repertoire]);
  });
});
