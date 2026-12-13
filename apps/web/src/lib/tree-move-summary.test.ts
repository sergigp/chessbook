import { describe, expect, it } from 'vitest';
import { TreeNode } from '@chessbook/domain/repertoire/tree-node';
import { epdAfter } from '../test-support/factories';
import { treeMoveSummary } from './tree-move-summary';

describe('treeMoveSummary', () => {
  it('should describe an own move with its replies', () => {
    const replies = [node('e7e5', 'e5'), node('c7c5', 'c5', { gap: true })];
    const path = [node('e2e4', 'e4', { mine: true, mastery: 0.6, incidence: 0.27, children: replies })];

    expect(treeMoveSummary(path)).toEqual({
      heading: '1.e4 · learning · reached in 27% of games',
      replies: '1 reply covered, 1 without an answer',
      canPractise: true,
    });
  });

  it('should describe a gap', () => {
    const path = [node('e2e4', 'e4', { mine: true }), node('c7c5', 'c5', { gap: true, incidence: 0.033 })];

    expect(treeMoveSummary(path)).toEqual({
      heading: '1…c5 · needs an answer · reached in 3.3% of games',
      canPractise: true,
    });
  });

  it('should describe an answered opponent move', () => {
    const path = [node('e2e4', 'e4', { incidence: 0.56, children: [node('e7e5', 'e5', { mine: true })] })];

    expect(treeMoveSummary(path)).toEqual({
      heading: "1.e4 · opponent's move · reached in 56% of games",
      canPractise: true,
    });
  });

  it('should leave out the incidence if unknown', () => {
    expect(treeMoveSummary([node('e2e4', 'e4', { mine: true })]).heading).toBe('1.e4 · new');
  });

  it('should not offer practice without moves of mine', () => {
    expect(treeMoveSummary([node('e2e4', 'e4', { children: [node('e7e5', 'e5')] })]).canPractise).toBe(false);
  });
});

function node(uci: string, san: string, overrides: Partial<TreeNode> = {}): TreeNode {
  return TreeNode.parse({
    uci,
    san,
    epdAfter: epdAfter('e4'),
    mine: false,
    disabled: false,
    due: false,
    gap: false,
    children: [],
    ...overrides,
  });
}
