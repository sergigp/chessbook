import { describe, expect, it } from 'vitest';
import { CoachModelError } from '../../infrastructure/repositories/claude-cli-coach-model';
import { askCoach } from './ask-coach';

describe('askCoach', () => {
  it('should keep the answer of the model', async () => {
    const answer = await askCoach(Promise.resolve({ text: 'Well played', sessionId: 's-1' }));

    expect(answer.unwrap()).toEqual({ text: 'Well played', sessionId: 's-1' });
  });

  it('should tell apart each reason the model could not answer', async () => {
    const reasons = ['missing', 'signed-out', 'limit', 'timeout', 'failed'] as const;

    const failures = await Promise.all(
      reasons.map(async (reason) => {
        const answer = await askCoach(Promise.reject(new CoachModelError(reason, `because ${reason}`)));
        return answer.isErr() && [answer.error._tag, answer.error.message];
      }),
    );

    expect(failures).toEqual([
      ['CoachMissing', 'because missing'],
      ['CoachSignedOut', 'because signed-out'],
      ['CoachLimitReached', 'because limit'],
      ['CoachTimeout', 'because timeout'],
      ['CoachFailed', 'because failed'],
    ]);
  });

  it('should throw on what is not a failure of the model', async () => {
    await expect(askCoach(Promise.reject(new Error('disk full')))).rejects.toThrow('disk full');
  });
});
