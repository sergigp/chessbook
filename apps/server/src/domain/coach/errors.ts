import { coachUnavailableMessage } from '@chessbook/domain/games/coach-unavailable-message';
import type { CoachAvailability } from '@chessbook/domain/games/coach-availability';
import { TaggedError } from 'better-result';

/** No Claude CLI at `CLAUDE_PATH` (or `claude` on the PATH). */
export class CoachMissing extends TaggedError('CoachMissing')<{ message: string }> {}
/** The CLI is not signed in (it answered with the `/login` sentinel or a 401). */
export class CoachSignedOut extends TaggedError('CoachSignedOut')<{ message: string }> {}
/** The subscription's usage allowance is exhausted. */
export class CoachLimitReached extends TaggedError('CoachLimitReached')<{ message: string }> {}
export class CoachTimeout extends TaggedError('CoachTimeout')<{ message: string }> {}
export class CoachFailed extends TaggedError('CoachFailed')<{ message: string }> {}

export type CoachFailure = CoachMissing | CoachSignedOut | CoachLimitReached | CoachTimeout | CoachFailed;

/** The coach cannot write now (turned off, CLI missing or signed out). */
export class CoachUnavailable extends TaggedError('CoachUnavailable')<{
  availability: Exclude<CoachAvailability, 'available'>;
  message: string;
}> {}

/** The coach's 503 when it cannot write. */
export function coachUnavailable(availability: Exclude<CoachAvailability, 'available'>): CoachUnavailable {
  return new CoachUnavailable({ availability, message: coachUnavailableMessage(availability) });
}
