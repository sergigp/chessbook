import { playLine } from '@chessbook/domain/chess/position';
import type { Line } from '@chessbook/domain/chess/line';
import type { Epd } from '@chessbook/domain/chess/epd';
import { START_EPD } from '@chessbook/domain/chess/epd';
import type { RepertoireMove } from '@chessbook/domain/repertoire/repertoire-move';
import type { PracticeGraph } from './practice-graph';

/** Ids of my enabled moves played along `line` or reachable from the position it reaches through the graph. */
export function lineMoveIds(graph: PracticeGraph, line: Line): ReadonlySet<string> {
  const plies = playLine(line) ?? [];
  const along = plies.flatMap((ply) => (graph.movesAt.get(ply.epdBefore) ?? []).filter((move) => move.uci === ply.uci));
  const below = movesFrom(graph, plies.at(-1)?.epdAfter ?? START_EPD);
  return new Set([...along, ...below].filter((move) => move.mine).map((move) => move.id));
}

function movesFrom(graph: PracticeGraph, start: Epd): RepertoireMove[] {
  const seen = new Set<Epd>([start]);
  const queue: Epd[] = [start];
  const moves: RepertoireMove[] = [];
  for (let epd = queue.shift(); epd !== undefined; epd = queue.shift()) {
    for (const move of graph.movesAt.get(epd) ?? []) {
      moves.push(move);
      if (seen.has(move.epdAfter)) continue;
      seen.add(move.epdAfter);
      queue.push(move.epdAfter);
    }
  }
  return moves;
}
