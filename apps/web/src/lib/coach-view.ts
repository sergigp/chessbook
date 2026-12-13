import { coachUnavailableMessage } from '@chessbook/domain/games/coach-unavailable-message';
import type { CoachExplanation } from '@chessbook/domain/games/coach-explanation';
import type { GameCoach } from '@chessbook/domain/games/game-coach';

/** What the coach's summary card shows. */
export interface CoachSummaryView {
  /** the summary, once written */
  readonly text: string | undefined;
  /** the summary is being written */
  readonly writing: boolean;
  /** why writing it failed */
  readonly error: string | undefined;
  /** why the coach cannot write */
  readonly unavailable: string | undefined;
  /** the button that writes it again */
  readonly action: 'Regenerate' | 'Try again' | undefined;
}

/** What is shown under a selected mistake about the coach's explanation of it. */
export interface CoachExplanationView {
  /** the explanation, once written: shown instead of the engine's facts */
  readonly text: string | undefined;
  readonly writing: boolean;
  /** writing it failed, with `error` as the reason */
  readonly failed: boolean;
  readonly error: string | undefined;
  /** the "Explain" button is offered */
  readonly explainable: boolean;
}

/** A coach text is queued or being written. */
export function isCoachWriting(status: GameCoach['status'] | undefined): boolean {
  return status === 'pending' || status === 'writing';
}

export function coachSummaryView(coach: GameCoach): CoachSummaryView {
  const finished = coach.status === 'done' || coach.status === 'failed';
  return {
    text: coach.summary || undefined,
    writing: !coach.summary && isCoachWriting(coach.status),
    error: coach.status === 'failed' ? (coach.error ?? 'The coach could not write the summary.') : undefined,
    unavailable: coach.availability === 'available' ? undefined : coachUnavailableMessage(coach.availability),
    action:
      coach.availability === 'available' && finished
        ? coach.status === 'failed'
          ? 'Try again'
          : 'Regenerate'
        : undefined,
  };
}

/** `canExplain`: the coach is available to explain the move. */
export function coachExplanationView(
  explanation: CoachExplanation | undefined,
  canExplain: boolean,
): CoachExplanationView {
  const text = explanation?.text || undefined;
  const writing = !text && isCoachWriting(explanation?.status);
  return {
    text,
    writing,
    failed: !text && explanation?.status === 'failed',
    error: explanation?.error,
    explainable: !text && canExplain && !isCoachWriting(explanation?.status),
  };
}
