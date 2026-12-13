import type { Side } from '@chessbook/domain/chess/side';
import type { PracticeOverview } from '@chessbook/domain/practice/practice-overview';
import type { RepertoireSummary } from '@chessbook/domain/repertoire/repertoire-summary';
import { formatDueIn } from './due-in';

export type OpeningReview =
  | { readonly kind: 'due'; readonly due: number; readonly white: number; readonly black: number }
  | { readonly kind: 'caught-up'; readonly nextDue: string }
  | { readonly kind: 'empty' };

export function openingReview(
  repertoires: readonly RepertoireSummary[],
  overview: PracticeOverview | undefined,
  now: Date,
): OpeningReview {
  const due = overview?.dueCount ?? 0;
  if (due > 0) {
    const dueOf = (side: Side) =>
      repertoires.filter((item) => item.side === side).reduce((sum, item) => sum + item.dueCount, 0);
    return { kind: 'due', due, white: dueOf('white'), black: dueOf('black') };
  }
  if (repertoires.every((item) => item.savedCount === 0)) return { kind: 'empty' };
  return { kind: 'caught-up', nextDue: formatDueIn(overview?.nextDueAt, now) ?? '' };
}
