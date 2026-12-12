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

  it('should read back a card with its last review', async () => {
    const cards = createSqliteTrainCardRepository(await testDatabase());
    const card = aTrainCard({ state: 2, reps: 1, lastReviewAt: '2026-11-29T12:00:00.000Z' });

    await cards.save(card);

    expect(await cards.list()).toEqual([card]);
  });
});
