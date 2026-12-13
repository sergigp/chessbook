import type { CoachAvailability } from '@chessbook/domain/games/coach-availability';

const COACH_STATUS: Record<CoachAvailability, string> = {
  available: 'Claude CLI ready.',
  off: 'Off: games get engine analysis only.',
  missing: 'Claude CLI not found: install it and sign in to get AI coaching.',
  'signed-out': 'Claude CLI not signed in: run `claude` in a terminal and sign in.',
};

const DESCRIPTION = 'Game summaries, mistake explanations and chat by Claude.';

/** The AI coach setting's description, with whether the Claude CLI can write once known. */
export function coachSettingDescription(availability: CoachAvailability | undefined): string {
  return availability ? `${DESCRIPTION} ${COACH_STATUS[availability]}` : DESCRIPTION;
}
