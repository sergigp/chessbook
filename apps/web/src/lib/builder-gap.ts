import { isWithinLineDepth } from '@chessbook/domain/settings/line-depth';
import { formatSanLine } from './move-notation';

/** What the builder says about a position of mine without a saved move. */
export interface GapCallout {
  readonly title: string;
  readonly text: string;
  /** autofill is offered */
  readonly autofill: boolean;
}

export type PositionNeed = 'needed' | 'rare' | 'past-depth';

/** Past the depth when `ply ≥ 2 × lineDepth`; else needed when incidence ≥ threshold or either is unknown. */
export function positionNeed(
  incidence: number | undefined,
  threshold: number | undefined,
  ply: number,
  lineDepth: number | undefined,
): PositionNeed {
  if (lineDepth !== undefined && !isWithinLineDepth(ply, lineDepth)) return 'past-depth';
  return incidence === undefined || threshold === undefined || incidence >= threshold ? 'needed' : 'rare';
}

/** The callout for a position without a saved move: a gap to fill when needed, optional otherwise. */
export function gapCallout(need: PositionNeed, lineDepth: number | undefined): GapCallout {
  switch (need) {
    case 'needed':
      return {
        title: 'This position is a gap',
        text: 'Choose a move below, play one on the board, or let autofill pick one for you.',
        autofill: true,
      };
    case 'rare':
      return optionalCallout('This position is rare at your coverage depth, so it is optional.');
    case 'past-depth':
      return optionalCallout(`This position is past your line depth (move ${lineDepth}), so it is optional.`);
    default: {
      const never: never = need;
      return never;
    }
  }
}

/** Where autofill starts, for its dialog: `after 1.e4 e5`, or `from the start`. */
export function autofillTarget(sans: readonly string[]): string {
  return sans.length ? `after ${formatSanLine(sans)}` : 'from the start';
}

function optionalCallout(text: string): GapCallout {
  return { title: 'No move saved here', text, autofill: false };
}
