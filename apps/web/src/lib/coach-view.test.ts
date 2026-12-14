import { describe, expect, it } from 'vitest';
import type { CoachExplanation } from '@chessbook/domain/games/coach-explanation';
import type { GameCoach } from '@chessbook/domain/games/game-coach';
import { coachExplanationView, coachSummaryView, isCoachWriting } from './coach-view';

describe('coach view', () => {
  it('should tell queued and written texts from the others', () => {
    expect((['pending', 'writing', 'done', 'failed', 'unavailable', undefined] as const).map(isCoachWriting)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it('should offer no action for a done summary', () => {
    expect(coachSummaryView(aCoach({ summary: 'You missed **Nf3**.' }))).toEqual({
      text: 'You missed **Nf3**.',
      writing: false,
      error: undefined,
      unavailable: undefined,
      action: undefined,
    });
  });

  it('should say the summary is being written', () => {
    expect(coachSummaryView(aCoach({ status: 'writing' }))).toEqual({
      text: undefined,
      writing: true,
      error: undefined,
      unavailable: undefined,
      action: undefined,
    });
  });

  it('should offer to try again after a failure', () => {
    expect([
      coachSummaryView(aCoach({ status: 'failed', error: 'The coach took too long' })),
      coachSummaryView(aCoach({ status: 'failed' })),
    ]).toEqual([
      {
        text: undefined,
        writing: false,
        error: 'The coach took too long',
        unavailable: undefined,
        action: 'Try again',
      },
      {
        text: undefined,
        writing: false,
        error: 'The coach could not write the summary.',
        unavailable: undefined,
        action: 'Try again',
      },
    ]);
  });

  it('should say why the coach cannot write and offer nothing', () => {
    expect(coachSummaryView(aCoach({ availability: 'missing', status: 'done', summary: 'Old summary' }))).toEqual({
      text: 'Old summary',
      writing: false,
      error: undefined,
      unavailable: 'Install and sign in to the Claude CLI to get AI coaching',
      action: undefined,
    });
  });

  it('should offer to explain a move the coach has not explained', () => {
    expect([coachExplanationView(undefined, true), coachExplanationView(undefined, false)]).toEqual([
      { text: undefined, writing: false, failed: false, error: undefined, explainable: true },
      { text: undefined, writing: false, failed: false, error: undefined, explainable: false },
    ]);
  });

  it('should show a written explanation instead of the offer', () => {
    expect(coachExplanationView(anExplanation({ status: 'done', text: 'It drops a pawn.' }), true)).toEqual({
      text: 'It drops a pawn.',
      writing: false,
      failed: false,
      error: undefined,
      explainable: false,
    });
  });

  it('should say the explanation is being written without offering it again', () => {
    expect(coachExplanationView(anExplanation({ status: 'pending' }), true)).toEqual({
      text: undefined,
      writing: true,
      failed: false,
      error: undefined,
      explainable: false,
    });
  });

  it('should show why the explanation failed and offer it again', () => {
    expect(coachExplanationView(anExplanation({ status: 'failed', error: 'Claude is busy' }), true)).toEqual({
      text: undefined,
      writing: false,
      failed: true,
      error: 'Claude is busy',
      explainable: true,
    });
  });

  it('should not offer to try again a failed summary when the coach is unavailable', () => {
    expect(coachSummaryView(aCoach({ availability: 'missing', status: 'failed', error: 'Claude not found' }))).toEqual({
      text: undefined,
      writing: false,
      error: 'Claude not found',
      unavailable: 'Install and sign in to the Claude CLI to get AI coaching',
      action: undefined,
    });
  });
});

function aCoach(overrides: Partial<GameCoach> = {}): GameCoach {
  return { availability: 'available', status: 'done', explanations: [], ...overrides };
}

function anExplanation(overrides: Partial<CoachExplanation> = {}): CoachExplanation {
  return { ply: 2, status: 'done', ...overrides };
}
