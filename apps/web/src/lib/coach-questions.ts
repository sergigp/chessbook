import { moveNumberLabel } from '@chessbook/domain/chess/move-number';

export function suggestedQuestions(shownMoveIsMyFlag: boolean): string[] {
  return [...(shownMoveIsMyFlag ? ['Why is this bad?'] : []), 'What was the plan?', 'Explain all my mistakes'];
}

/** `at 43. h5`, `at 10… O-O`, `at the start` */
export function askedAtLabel(ply: number, sans: readonly string[]): string {
  return ply === 0 ? 'at the start' : `at ${moveNumberLabel(ply - 1)} ${sans[ply - 1] ?? ''}`;
}
