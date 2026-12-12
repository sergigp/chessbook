import { describe, expect, it } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { testDatabase } from '../shared/test-database';
import { aTrainCard } from '../testing/train-card-builder';
import { createSqliteTrainCardRepository } from './sqlite-train-card-repository';

describe('sqlite train card repository', () => {
  it('should read back a card without a last review', async () => {
    const cards = createSqliteTrainCardRepository(await testDatabase());
    const card = aTrainCard();

    await cards.save(card);

    expect(await cards.find(START_EPD)).toEqual(card);
  });
});
