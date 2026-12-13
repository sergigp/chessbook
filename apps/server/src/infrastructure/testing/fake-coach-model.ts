import {
  CoachModelError,
  type CoachAnswer,
  type CoachModel,
  type CoachModelStatus,
} from '../repositories/claude-cli-coach-model';

export interface FakeCoachModel extends CoachModel {
  /** every prompt, in order, with the session it continued */
  readonly prompts: { prompt: string; sessionId?: string | undefined; timeoutMs?: number | undefined }[];
  setStatus(status: CoachModelStatus): void;
  /** answers the next calls in order (an error is thrown); afterwards `Coach answer N` */
  answerWith(...answers: (string | CoachModelError)[]): void;
}

/** Scripted coach: answers `Coach answer 1`, `Coach answer 2`… with session `session-1` unless told otherwise. */
export function fakeCoachModel(): FakeCoachModel {
  const prompts: { prompt: string; sessionId?: string | undefined; timeoutMs?: number | undefined }[] = [];
  const queued: (string | CoachModelError)[] = [];
  const state: { status: CoachModelStatus } = { status: 'available' };
  const answer = async (prompt: string, sessionId?: string, timeoutMs?: number): Promise<CoachAnswer> => {
    prompts.push({ prompt, sessionId, ...(timeoutMs !== undefined && { timeoutMs }) });
    const next = queued.shift() ?? `Coach answer ${prompts.length}`;
    if (typeof next !== 'string') throw next;
    return { text: next, sessionId: sessionId ?? 'session-1', model: 'fake-model' };
  };
  return {
    prompts,
    setStatus: (status) => {
      state.status = status;
    },
    answerWith: (...answers) => {
      queued.push(...answers);
    },
    status: () => Promise.resolve(state.status),
    complete: (prompt, options) => answer(prompt, undefined, options?.timeoutMs),
    chat: (prompt, sessionId) => answer(prompt, sessionId),
  };
}

export const failingAnswer = (message = 'The coach failed: boom'): CoachModelError =>
  new CoachModelError('failed', message);
