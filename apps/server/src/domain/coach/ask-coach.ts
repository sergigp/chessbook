import { Result } from 'better-result';
import { CoachModelError, type CoachAnswer } from '../../infrastructure/repositories/claude-cli-coach-model';
import {
  CoachFailed,
  CoachLimitReached,
  CoachMissing,
  CoachSignedOut,
  CoachTimeout,
  type CoachFailure,
} from './errors';

/** The model's answer, or why it could not answer; anything but a {@link CoachModelError} is thrown on. */
export async function askCoach(answer: Promise<CoachAnswer>): Promise<Result<CoachAnswer, CoachFailure>> {
  try {
    return Result.ok(await answer);
  } catch (error) {
    if (error instanceof CoachModelError) return Result.err(coachFailureOf(error));
    throw error;
  }
}

function coachFailureOf({ reason, message }: CoachModelError): CoachFailure {
  switch (reason) {
    case 'missing':
      return new CoachMissing({ message });
    case 'signed-out':
      return new CoachSignedOut({ message });
    case 'limit':
      return new CoachLimitReached({ message });
    case 'timeout':
      return new CoachTimeout({ message });
    case 'failed':
      return new CoachFailed({ message });
    default: {
      const never: never = reason;
      return never;
    }
  }
}
