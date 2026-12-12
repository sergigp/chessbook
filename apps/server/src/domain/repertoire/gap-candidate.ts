import { z } from 'zod';
import { Epd } from '@chessbook/domain/chess/epd';
import { Line } from '@chessbook/domain/chess/line';

/** A position of the repertoire side that needs a move and has none. */
export const GapCandidate = z.object({
  epd: Epd,
  line: Line,
  incidence: z.number().min(0),
});
export type GapCandidate = z.infer<typeof GapCandidate>;

/** Fill order: higher incidence first, shorter line on ties (also the order of `analysis.gaps`). */
export function byFillPriority(a: GapCandidate, b: GapCandidate): number {
  return b.incidence - a.incidence || a.line.length - b.line.length;
}
