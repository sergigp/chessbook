import type { RepertoireMove } from '@chessbook/domain/repertoire/repertoire-move';
import { isWithinLineDepth } from '@chessbook/domain/settings/line-depth';
import { moveKey, type AnalysisLimits, type RepertoireAnalysis } from './repertoire-analysis';
import { subtreeMoves, withOrphans, type RepertoireGraph } from './repertoire-graph';

/**
 * Moves "Trim unnecessary moves" removes: every subtree rooted at an unneeded move where every move is non-manual and
 * unneeded too (a transposition reached through a needed line keeps it), plus the moves left unreachable afterwards. A
 * move is unneeded when its incidence is below threshold/2, or when it is played from a position whose fewest-ply path
 * is past the line depth. Moves without a known incidence are kept.
 */
export function selectTrimmable(
  graph: RepertoireGraph,
  analysis: RepertoireAnalysis,
  { threshold, lineDepth }: AnalysisLimits,
): RepertoireMove[] {
  const limit = threshold / 2;
  const incidence = (move: RepertoireMove) => analysis.moveIncidence[moveKey(move.epd, move.uci)];
  const pastDepth = (move: RepertoireMove) => {
    const ply = analysis.positions[move.epd]?.ply;
    return ply !== undefined && !isWithinLineDepth(ply, lineDepth);
  };
  const trimmable = (move: RepertoireMove) => {
    const value = incidence(move);
    return move.source !== 'manual' && value !== undefined && (value < limit || pastDepth(move));
  };
  const selected = new Set(
    graph.moves
      .filter(trimmable)
      .flatMap((root) => {
        const subtree = [root, ...subtreeMoves(graph, root.epdAfter)];
        return subtree.every(trimmable) ? subtree : [];
      })
      .map((move) => move.id),
  );
  return withOrphans(graph, selected);
}
