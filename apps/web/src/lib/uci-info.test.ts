import { describe, expect, it } from 'vitest';
import { parseBestMove, parseInfoLine } from './uci-info';

const INFO =
  'info depth 14 seldepth 18 multipv 1 score cp 31 nodes 120000 nps 900000 hashfull 40 time 133 pv e2e4 e7e5 g1f3';

describe('parseInfoLine', () => {
  it('should parse a white-to-move score as is', () => {
    expect(parseInfoLine(INFO, 'white')).toEqual({ depth: 14, multipv: 1, cp: 31, pv: ['e2e4', 'e7e5', 'g1f3'] });
  });

  it('should flip a black-to-move score to White point of view', () => {
    expect(parseInfoLine('info depth 9 score mate 2 pv d8h4', 'black')).toEqual({
      depth: 9,
      multipv: 1,
      mate: -2,
      pv: ['d8h4'],
    });
  });

  it('should parse a second principal variation', () => {
    expect(parseInfoLine('info depth 10 multipv 2 score cp 20 pv d2d4', 'white')).toEqual({
      depth: 10,
      multipv: 2,
      cp: 20,
      pv: ['d2d4'],
    });
  });

  it('should ignore bounds, scores without a depth and non-score info', () => {
    expect([
      parseInfoLine('info depth 10 score cp 20 lowerbound pv e2e4', 'white'),
      parseInfoLine('info string NNUE evaluation enabled', 'white'),
      parseInfoLine('info score cp 20 pv e2e4', 'white'),
      parseInfoLine('readyok', 'white'),
    ]).toEqual([undefined, undefined, undefined, undefined]);
  });
});

describe('parseBestMove', () => {
  it('should read the best move', () => {
    expect([
      parseBestMove('bestmove e1g1 ponder e8g8'),
      parseBestMove('bestmove (none)'),
      parseBestMove('uciok'),
    ]).toEqual(['e1g1', undefined, undefined]);
  });
});
