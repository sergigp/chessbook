import { z } from 'zod';

/** How often games are synced in the background; 0 = never. */
export const AUTO_SYNC_MINUTES = [0, 15, 30, 60, 180, 360] as const;
export const AutoSyncMinutes = z.union(AUTO_SYNC_MINUTES.map((minutes) => z.literal(minutes)));
export type AutoSyncMinutes = z.infer<typeof AutoSyncMinutes>;
