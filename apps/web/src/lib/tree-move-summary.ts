import type { TreeNode } from '@chessbook/domain/repertoire/tree-node';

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
  return { heading: '', canPractise: false };
}
