import { describe, expect, it } from 'vitest';
import { aGame } from '../../infrastructure/testing/game-builder';
import { GameId } from '../games/game-id';
import { analysisQueue } from './analysis-queue';
import type { AnalysisSummary } from './analysis-summary';
import { ANALYSIS_VERSION } from './analysis-version';

const NOW = new Date('2026-12-01T12:00:00.000Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
const game = (id: string, days: number) => aGame({ id, playedAt: daysAgo(days) });
const summary = (id: string, overrides: Partial<AnalysisSummary> = {}): [GameId, AnalysisSummary] => [
  GameId.parse(id),
  { gameId: GameId.parse(id), version: ANALYSIS_VERSION, status: 'done', updatedAt: NOW.toISOString(), ...overrides },
];

describe('analysis queue', () => {
  it('should queue unanalysed games of the last 60 days, newest first', () => {
    const games = [game('lichess:old', 90), game('lichess:a', 10), game('lichess:b', 2)];

    expect(analysisQueue(games, new Map(), NOW)).toEqual(['lichess:b', 'lichess:a']);
  });

  it('should put requested games first, earliest request first, whatever their age', () => {
    const games = [game('lichess:recent', 1), game('lichess:old', 90), game('lichess:older', 120)];
    const summaries = new Map([
      summary('lichess:old', { status: 'queued', requestedAt: daysAgo(0.1) }),
      summary('lichess:older', { status: 'queued', requestedAt: daysAgo(0.2) }),
    ]);

    expect(analysisQueue(games, summaries, NOW)).toEqual(['lichess:older', 'lichess:old', 'lichess:recent']);
  });

  it('should redo an analysis of an older version and resume an interrupted one', () => {
    const games = [game('lichess:v0', 1), game('lichess:cut', 2), game('lichess:done', 3)];
    const summaries = new Map([
      summary('lichess:v0', { version: 0 }),
      summary('lichess:cut', { status: 'analysing' }),
      summary('lichess:done'),
    ]);

    expect(analysisQueue(games, summaries, NOW)).toEqual(['lichess:v0', 'lichess:cut']);
  });

  it('should retry a failed analysis only after an hour', () => {
    const games = [game('lichess:fresh', 1), game('lichess:stale', 2)];
    const summaries = new Map([
      summary('lichess:fresh', { status: 'failed', updatedAt: daysAgo(0.01) }),
      summary('lichess:stale', { status: 'failed', updatedAt: daysAgo(0.05) }),
    ]);

    expect(analysisQueue(games, summaries, NOW)).toEqual(['lichess:stale']);
  });

  it('should queue a game played exactly 60 days ago', () => {
    expect(analysisQueue([game('lichess:edge', 60)], new Map(), NOW)).toEqual(['lichess:edge']);
  });

  it('should order backlog games played at the same time by id, highest first', () => {
    const games = [game('lichess:a', 1), game('lichess:c', 1), game('lichess:b', 1)];

    expect(analysisQueue(games, new Map(), NOW)).toEqual(['lichess:c', 'lichess:b', 'lichess:a']);
  });

  it('should retry a failed analysis exactly an hour after it failed', () => {
    const summaries = new Map([
      summary('lichess:failed', { status: 'failed', updatedAt: new Date(NOW.getTime() - 3_600_000).toISOString() }),
    ]);

    expect(analysisQueue([game('lichess:failed', 1)], summaries, NOW)).toEqual(['lichess:failed']);
  });
});
