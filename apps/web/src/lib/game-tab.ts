import { z } from 'zod';

export const GameTab = z.enum(['review', 'moves', 'coach']);
export type GameTab = z.infer<typeof GameTab>;

/** review for a missing or unknown value */
export function gameTabOf(param: string | null): GameTab {
  return GameTab.safeParse(param).data ?? 'review';
}
