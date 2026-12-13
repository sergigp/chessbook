import { TaggedError } from 'better-result';

/** The engine could not analyse a position (missing binary, crash, timeout). */
export class EngineFailure extends TaggedError('EngineFailure')<{ message: string }> {}
