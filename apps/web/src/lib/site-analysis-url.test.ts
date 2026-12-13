import { describe, expect, it } from 'vitest';
import { epdAfter } from '../test-support/factories';
import { siteAnalysisUrl } from './site-analysis-url';

const EPD = epdAfter('1.e4');
const CHESSCOM =
  'https://www.chess.com/analysis?fen=rnbqkbnr%2Fpppppppp%2F8%2F8%2F4P3%2F8%2FPPPP1PPP%2FRNBQKBNR%20b%20KQkq%20-%200%201';
const LICHESS = 'https://lichess.org/analysis/standard/rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR_b_KQkq_-_0_1';

describe('site analysis url', () => {
  it('should build a chess.com analysis url from the fen', () => {
    expect(siteAnalysisUrl('chesscom', EPD, 'white')).toBe(CHESSCOM);
  });

  it('should flip the chess.com board for black', () => {
    expect(siteAnalysisUrl('chesscom', EPD, 'black')).toBe(`${CHESSCOM}&flip=true`);
  });

  it('should build a lichess analysis url', () => {
    expect(siteAnalysisUrl('lichess', EPD, 'white')).toBe(LICHESS);
  });

  it('should flip the lichess board for black', () => {
    expect(siteAnalysisUrl('lichess', EPD, 'black')).toBe(`${LICHESS}?color=black`);
  });
});
