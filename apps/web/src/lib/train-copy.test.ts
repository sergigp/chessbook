import { describe, expect, it } from 'vitest';
import { trainOverview } from '../test-support/factories';
import { analysisProgress } from './train-copy';

describe('train copy', () => {
  it('should describe analysis progress', () => {
    expect(analysisProgress(trainOverview({ totalGames: 100, analysedGames: 34 }))).toEqual('Analysed 34/100 games');
  });

  it('should describe a finished analysis', () => {
    expect(analysisProgress(trainOverview({ totalGames: 6, analysedGames: 6 }))).toEqual('All 6 recent games analysed');
  });
});
