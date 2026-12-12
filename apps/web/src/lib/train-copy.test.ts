import { describe, expect, it } from 'vitest';
import { trainOverview, trainPuzzle } from '../test-support/factories';
import { analysisProgress, bestMoveLabel, playedInGame } from './train-copy';

describe('train copy', () => {
  it('should describe analysis progress', () => {
    expect(analysisProgress(trainOverview({ totalGames: 100, analysedGames: 34 }))).toEqual('Analysed 34/100 games');
  });

  it('should describe a finished analysis', () => {
    expect(analysisProgress(trainOverview({ totalGames: 6, analysedGames: 6 }))).toEqual('All 6 recent games analysed');
  });

  it('should describe the game a move was played in', () => {
    const now = new Date('2026-12-01T12:00:00.000Z');

    expect(playedInGame(trainPuzzle(), now)).toEqual('In the game you played Ke2 vs rival (1490) · Nov 28 · blitz');
  });

  it('should describe the game without the opponent rating if unknown', () => {
    const puzzle = trainPuzzle();
    const now = new Date('2026-12-01T12:00:00.000Z');

    expect(playedInGame({ ...puzzle, game: { ...puzzle.game, opponentRating: undefined } }, now)).toEqual(
      'In the game you played Ke2 vs rival · Nov 28 · blitz',
    );
  });

  it('should label the repertoire move for opening positions', () => {
    expect([bestMoveLabel(trainPuzzle({ kind: 'opening' })), bestMoveLabel(trainPuzzle())]).toEqual([
      'Your repertoire: Nf3',
      'Best move: Nf3',
    ]);
  });
});
