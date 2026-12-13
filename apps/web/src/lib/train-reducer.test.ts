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
      {
        ...initialTrainState,
        phase: 'awaiting',
        step: 1,
        moves: ['g1f3', 'b8c6'],
        stepGrades: ['best'],
        moveScores: [undefined],
      },
    ]);
  });

  it('should finish on a failed step', () => {
    const state = run({ type: 'contextShown' }, { type: 'moved', uci: 'd2d4', grade: 'mistake' });

    expect([state.phase, state.solved]).toEqual(['finished', 0]);
  });

  it("should record each finished position's result", () => {
    const solved = run({ type: 'contextShown' }, { type: 'moved', uci: 'g1f3', grade: 'good' });
    const failed = run({ type: 'contextShown' }, { type: 'moved', uci: 'd2d4', grade: 'mistake' });

    expect([solved.results, failed.results]).toEqual([[true], [false]]);
  });

  it('should keep the results on the next position', () => {
    const state = run({ type: 'contextShown' }, { type: 'moved', uci: 'd2d4', grade: 'mistake' }, { type: 'next' });

    expect(state).toEqual({ ...initialTrainState, index: 1, results: [false] });
  });

  it('should solve a forcing line when every asked move is best', () => {
    const state = run(
      { type: 'contextShown' },
      { type: 'moved', uci: 'g1f3', grade: 'best' },
      { type: 'replied' },
      { type: 'moved', uci: 'f1b5', grade: 'best' },
    );

    expect(state).toEqual({
      ...initialTrainState,
      phase: 'finished',
      step: 1,
      moves: ['g1f3', 'b8c6', 'f1b5'],
      stepGrades: ['best', 'best'],
      moveScores: [undefined, undefined],
      solved: 1,
      results: [true],
    });
  });

  it('should fail a forcing line at a later failed step', () => {
    const state = run(
      { type: 'contextShown' },
      { type: 'moved', uci: 'g1f3', grade: 'best' },
      { type: 'replied' },
      { type: 'moved', uci: 'a2a3', grade: 'mistake' },
    );

    expect(state).toEqual({
      ...initialTrainState,
      phase: 'finished',
      step: 1,
      moves: ['g1f3', 'b8c6', 'a2a3'],
      stepGrades: ['best', 'mistake'],
      moveScores: [undefined, undefined],
      solved: 0,
      results: [false],
    });
  });

  it('should end a forcing line solved on a best move other than the solution', () => {
    const state = run({ type: 'contextShown' }, { type: 'moved', uci: 'b1c3', grade: 'best' });

    expect(state).toEqual({
      ...initialTrainState,
      phase: 'finished',
      moves: ['b1c3'],
      stepGrades: ['best'],
      moveScores: [undefined],
      solved: 1,
      results: [true],
    });
  });

  it('should ignore events out of their phase', () => {
    const awaiting = run({ type: 'contextShown' }, { type: 'moved', uci: 'g1f3', grade: 'best' }, { type: 'replied' });
    const checking = run({ type: 'contextShown' }, { type: 'moved', uci: 'd2d4', grade: undefined });
    const ignored: readonly [TrainState, TrainEvent][] = [
      [checking, { type: 'contextShown' }],
      [awaiting, { type: 'checked', grade: 'best' }],
      [awaiting, { type: 'uncheckable' }],
      [awaiting, { type: 'replied' }],
      [checking, { type: 'moved', uci: 'g1f3', grade: 'best' }],
    ];

    expect(ignored.map(([state, event]) => trainReducer([line])(state, event))).toEqual(
      ignored.map(([state]) => state),
    );
  });

  it('should keep the score of each graded move', () => {
    const state = run(
      { type: 'contextShown' },
      { type: 'moved', uci: 'g1f3', grade: 'best', score: { cp: 50 } },
      { type: 'replied' },
      { type: 'moved', uci: 'a2a3', grade: undefined },
      { type: 'checked', grade: 'mistake', score: { cp: -100 } },
    );

    expect(state.moveScores).toEqual([{ cp: 50 }, { cp: -100 }]);
  });

  it('should count solved positions', () => {
    const state = run({ type: 'contextShown' }, { type: 'moved', uci: 'b1c3', grade: 'good' }, { type: 'next' });

    expect(state).toEqual({ ...initialTrainState, index: 1, solved: 1, results: [true] });
  });
});

function run(...events: readonly TrainEvent[]): TrainState {
  return events.reduce(trainReducer([line, line]), initialTrainState);
}
