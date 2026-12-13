import type { CoachAvailability } from './coach-availability';

/** Why the coach cannot write, as the game page and the coach endpoints' 503 say it. */
export function coachUnavailableMessage(availability: Exclude<CoachAvailability, 'available'>): string {
  switch (availability) {
    case 'off':
      return 'The AI coach is turned off in Settings';
    case 'missing':
      return 'Install and sign in to the Claude CLI to get AI coaching';
    case 'signed-out':
      return 'Sign in to the Claude CLI (run `claude` in a terminal) to get AI coaching';
    default: {
      const never: never = availability;
      return never;
    }
  }
}
