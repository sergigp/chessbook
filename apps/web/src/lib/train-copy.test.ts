import { describe, expect, it } from 'vitest';
import { trainOverview, trainPuzzle } from '../test-support/factories';
import {
  analysisProgress,
  bestMoveLabel,
  kindResultLabel,
  mistakeScoresLabel,
  pipLabel,
  playedInGame,
} from './train-copy';

describe('train copy', () => {
  it('should label the result of each kind', () => {
    expect([
      kindResultLabel({ kind: 'blunder', solved: 2, total: 3 }),
      kindResultLabel({ kind: 'missed-chance', solved: 1, total: 1 }),
      kindResultLabel({ kind: 'ordinary', solved: 0, total: 2 }),
      kindResultLabel({ kind: 'opening', solved: 2, total: 2 }),
    ]).toEqual(['Blunders 2/3', 'Missed chances 1/1', 'Ordinary 0/2', 'Opening 2/2']);
  });

  it('should label each pip with its position and state', () => {
    expect([pipLabel(0, 'todo'), pipLabel(1, 'current'), pipLabel(2, 'solved'), pipLabel(3, 'failed')]).toEqual([
      'Position 1: to do',
      'Position 2: current',
      'Position 3: solved',
      'Position 4: failed',
    ]);
  });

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

  it('should label my move and the best move scores', () => {
    expect(mistakeScoresLabel('Ke2', { cp: -200 }, 'Nf3', { mate: 3 })).toEqual('Your move Ke2: -2.00 · Best Nf3: M3');
  });

  it('should label an unknown score', () => {
    expect(mistakeScoresLabel('Ke2', undefined, 'Nf3', { cp: 50 })).toEqual('Your move Ke2: – · Best Nf3: +0.50');
  });
});
