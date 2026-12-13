import { describe, expect, it } from 'vitest';
import { coachSettingDescription } from './coach-setting-description';

describe('coach setting description', () => {
  it('should add whether the Claude CLI can write', () => {
    expect((['available', 'off', 'missing', 'signed-out'] as const).map(coachSettingDescription)).toEqual([
      'Game summaries, mistake explanations and chat by Claude. Claude CLI ready.',
      'Game summaries, mistake explanations and chat by Claude. Off: games get engine analysis only.',
      'Game summaries, mistake explanations and chat by Claude. Claude CLI not found: install it and sign in to get AI coaching.',
      'Game summaries, mistake explanations and chat by Claude. Claude CLI not signed in: run `claude` in a terminal and sign in.',
    ]);
  });

  it('should describe the coach alone while its status is unknown', () => {
    expect(coachSettingDescription(undefined)).toBe('Game summaries, mistake explanations and chat by Claude.');
  });
});
