import type { Line } from '@chessbook/domain/chess/line';
import type { PracticeGraph } from './practice-graph';

/** Ids of my enabled moves played along `line` or reachable from the position it reaches through the graph. */
export function lineMoveIds(graph: PracticeGraph, line: Line): ReadonlySet<string> {
  return new Set();
}
