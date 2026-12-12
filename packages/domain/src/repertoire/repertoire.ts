import { z } from 'zod';
import { Side } from '../chess/side';
import { CoverageThreshold } from '../settings/coverage-threshold';
import { LineDepth } from '../settings/line-depth';
import { RepertoireId } from './repertoire-id';
import { RepertoireName } from './repertoire-name';

export const Repertoire = z.object({
  id: RepertoireId,
  name: RepertoireName,
  side: Side,
  coverageThreshold: CoverageThreshold.optional(),
  lineDepth: LineDepth.optional(),
  createdAt: z.iso.datetime(),
});
export type Repertoire = z.infer<typeof Repertoire>;

export function withName(repertoire: Repertoire, name: RepertoireName): Repertoire {
  return { ...repertoire, name };
}

export function withCoverageThreshold(
  repertoire: Repertoire,
  coverageThreshold: CoverageThreshold | undefined,
): Repertoire {
  return { ...repertoire, coverageThreshold };
}

export function withLineDepth(repertoire: Repertoire, lineDepth: LineDepth | undefined): Repertoire {
  return { ...repertoire, lineDepth };
}
