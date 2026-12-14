import { describe, expect, it } from 'vitest';
import { GameEnding } from '@chessbook/domain/games/game-ending';
import { aGameListItem } from '../test-support/factories';
import { clockControlLabel, gameHeaderLine } from './game-header';

const NOW = new Date('2026-12-14T10:00:00.000Z');

describe('game header', () => {
  it('should join the known parts of the header', () => {
    const game = aGameListItem({
      result: 'win',
      ending: 'resignation',
      clockControl: { baseSeconds: 600, incrementSeconds: 0 },
      playedAt: '2026-12-13T12:00:00.000Z',
    });

    expect([gameHeaderLine(game, NOW), gameHeaderLine(aGameListItem({ mySide: 'black' }), NOW)]).toEqual([
      'Won · resignation · 10 min · Dec 13 · White',
      'Lost · Nov 28 · Black',
    ]);
  });

  it('should label each ending', () => {
    const endings = GameEnding.options.map((ending) => gameHeaderLine(aGameListItem({ ending }), NOW).split(' · ')[1]);

    expect(endings).toEqual([
      'checkmate',
      'resignation',
      'on time',
      'abandonment',
      'stalemate',
      'agreement',
      'repetition',
      'insufficient material',
      '50-move rule',
    ]);
  });

  it('should label time controls with and without increment', () => {
    const labels = [
      [600, 0],
      [180, 2],
      [30, 0],
    ].map(([baseSeconds = 0, incrementSeconds = 0]) => clockControlLabel({ baseSeconds, incrementSeconds }));

    expect(labels).toEqual(['10 min', '3+2', '30s']);
  });
});
