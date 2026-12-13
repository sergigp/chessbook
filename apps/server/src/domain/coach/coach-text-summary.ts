import type { StoredCoachText } from './stored-coach-text';

/** A stored coach text without what was written (text, model, error), for the background queue. */
export type CoachTextSummary = Pick<
  StoredCoachText,
  'gameId' | 'ply' | 'status' | 'promptVersion' | 'requestedAt' | 'updatedAt'
>;
