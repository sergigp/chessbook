import type { SideScore } from './engine-analysis';

const WIN_K = 0.00368208;
const CP_CLAMP = 1000;

/** Winning chances (0–100) of the side to move, the Lichess sigmoid; a mate is 100 or 0. */
export function winPercent(score: SideScore): number {
  if ('mate' in score) return score.mate > 0 ? 100 : 0;
  const cp = Math.max(-CP_CLAMP, Math.min(CP_CLAMP, score.cp));
  return 50 + 50 * (2 / (1 + Math.exp(-WIN_K * cp)) - 1);
}
