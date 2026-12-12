import { describe, expect, it } from 'vitest';
import { trainPuzzle } from '../test-support/factories';
import { initialTrainState, trainReducer, type TrainEvent, type TrainState } from './train-reducer';

const line = trainPuzzle({ solution: ['g1f3', 'b8c6', 'f1b5'], bestScores: [{ cp: 50 }, { cp: 60 }] });

describe('train reducer', () => {
  it('should wait for the context move', () => {
    const moved: TrainEvent = { type: 'moved', uci: 'g1f3', grade: 'best' };

    expect([run(moved).phase, run({ type: 'contextShown' }).phase]).toEqual(['context', 'awaiting']);
  });

  it('should move to checking for an unknown move', () => {
    const state = run({ type: 'contextShown' }, { type: 'moved', uci: 'd2d4', grade: undefined });

    expect(state).toEqual({ ...initialTrainState, phase: 'checking', moves: ['d2d4'] });
  });

  it('should reply after a best solution move with steps left', () => {
    const replying = run({ type: 'contextShown' }, { type: 'moved', uci: 'g1f3', grade: 'best' });
    const replied = trainReducer([line])(replying, { type: 'replied' });

    expect([replying.phase, replied]).toEqual([
      'replying',
      { ...initialTrainState, phase: 'awaiting', step: 1, moves: ['g1f3', 'b8c6'], stepGrades: ['best'] },
    ]);
  });

  it('should finish on a failed step', () => {
    const state = run({ type: 'contextShown' }, { type: 'moved', uci: 'd2d4', grade: 'mistake' });

    expect([state.phase, state.solved]).toEqual(['finished', 0]);
  });

  it('should count solved positions', () => {
    const state = run({ type: 'contextShown' }, { type: 'moved', uci: 'b1c3', grade: 'good' }, { type: 'next' });

    expect(state).toEqual({ ...initialTrainState, index: 1, solved: 1 });
  });
});

function run(...events: readonly TrainEvent[]): TrainState {
  return events.reduce(trainReducer([line, line]), initialTrainState);
}
