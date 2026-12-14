import { describe, expect, it } from 'vitest';
import { askedAtLabel, suggestedQuestions } from './coach-questions';

describe('coach questions', () => {
  it('should suggest why a move is bad only on my flagged move', () => {
    expect([suggestedQuestions(true), suggestedQuestions(false)]).toEqual([
      ['Why is this bad?', 'What was the plan?', 'Explain all my mistakes'],
      ['What was the plan?', 'Explain all my mistakes'],
    ]);
  });

  it('should label the position asked about', () => {
    expect([0, 1, 2].map((ply) => askedAtLabel(ply, ['e4', 'O-O']))).toEqual(['at the start', 'at 1. e4', 'at 1… O-O']);
  });
});
