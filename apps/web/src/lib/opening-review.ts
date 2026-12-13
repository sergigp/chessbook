import type { PracticeOverview } from '@chessbook/domain/practice/practice-overview';
import type { RepertoireSummary } from '@chessbook/domain/repertoire/repertoire-summary';

export type OpeningReview =
  | { readonly kind: 'due'; readonly due: number; readonly white: number; readonly black: number }
  | { readonly kind: 'caught-up'; readonly nextDue: string }
  | { readonly kind: 'empty' };

export function openingReview(
  repertoires: readonly RepertoireSummary[],
  overview: PracticeOverview | undefined,
  now: Date,
): OpeningReview {
  return { kind: 'empty' };
}
