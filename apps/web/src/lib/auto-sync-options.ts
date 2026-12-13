import { AUTO_SYNC_MINUTES, AutoSyncMinutes } from '@chessbook/domain/settings/auto-sync-minutes';

/** The background sync intervals for a segmented control: id `'60'`, label `'1 h'`. */
export const AUTO_SYNC_OPTIONS: readonly { readonly id: string; readonly label: string }[] = AUTO_SYNC_MINUTES.map(
  (minutes) => ({ id: String(minutes), label: autoSyncLabel(minutes) }),
);

/** The interval an option id stands for. */
export function toAutoSyncMinutes(id: string): AutoSyncMinutes {
  return AutoSyncMinutes.parse(Number(id));
}

function autoSyncLabel(minutes: AutoSyncMinutes): string {
  if (minutes === 0) return 'Off';
  return minutes < 60 ? `${minutes} min` : `${minutes / 60} h`;
}
