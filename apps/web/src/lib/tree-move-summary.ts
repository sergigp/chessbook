import type { TreeNode } from '@chessbook/domain/repertoire/tree-node';
import { moveLabel } from './move-notation';
import { formatIncidence } from './percent';
import { moveStatus } from './tree-filter';

export interface TreeMoveSummary {
  /** "3.Bf4 · learning · reached in 27% of games" */
  readonly heading: string;
  /** own move: "6 replies covered, 1 without an answer" */
  readonly replies?: string | undefined;
  /** a move of mine is on the path or below the selected node */
  readonly canPractise: boolean;
}

/** `path` runs from the first move to the selected node. */
export function treeMoveSummary(path: readonly TreeNode[]): TreeMoveSummary {
  const node = path.at(-1);
  if (!node) return { heading: '', canPractise: false };
  const status = node.mine ? moveStatus(node) : node.gap ? 'needs an answer' : "opponent's move";
  const reached = node.incidence === undefined ? [] : [`reached in ${formatIncidence(node.incidence)} of games`];
  return {
    heading: [moveLabel(path.length - 1, node.san), status, ...reached].join(' · '),
    replies: node.mine ? repliesOf(node) : undefined,
    canPractise: path.some((step) => step.mine) || hasOwnMove(node),
  };
}

function repliesOf({ children }: TreeNode): string | undefined {
  if (children.length === 0) return undefined;
  const gaps = children.filter((reply) => reply.gap).length;
  const covered = children.length - gaps;
  return `${covered} ${covered === 1 ? 'reply' : 'replies'} covered, ${gaps} without an answer`;
}

function hasOwnMove(node: TreeNode): boolean {
  return node.children.some((child) => child.mine || hasOwnMove(child));
}
