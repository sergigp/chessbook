import { NO_LINE_LIMIT } from '@chessbook/domain/settings/line-depth';

/** ", to move 10" for the overview coverage note; "" for No limit. */
export function lineDepthNote(lineDepth: number): string {
  return lineDepth >= NO_LINE_LIMIT ? '' : `, to move ${lineDepth}`;
}
