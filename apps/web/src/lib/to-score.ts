import type { Score } from '@chessbook/domain/chess/score';
import type { EngineScore } from './engine-score';

/** The score of an engine result; undefined before the engine reported one. */
export function toScore({ cp, mate }: EngineScore): Score | undefined {
  if (mate !== undefined) return { mate };
  return cp === undefined ? undefined : { cp };
}
