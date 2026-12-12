import { describe, expect, it } from 'vitest';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';
import { replacesEvaluation } from './evaluation-precedence';

describe('replacesEvaluation', () => {
  it('should let a deeper evaluation replace a shallower one', () => {
    expect(replacesEvaluation(evaluation('browser', 30), evaluation('cloud', 20))).toEqual(true);
  });

  it('should keep a deeper evaluation of the same kind', () => {
    expect(replacesEvaluation(evaluation('browser', 20), evaluation('cloud', 20))).toEqual(false);
  });

  it('should never let a train evaluation replace another source', () => {
    expect(replacesEvaluation(evaluation('train', 30), evaluation('cloud', 8))).toEqual(false);
  });

  it('should let any other source replace a train evaluation', () => {
    expect(replacesEvaluation(evaluation('cloud', 8), evaluation('train', 30))).toEqual(true);
  });

  it('should let a deeper train evaluation replace a train one', () => {
    expect(replacesEvaluation(evaluation('train', 16), evaluation('train', 12))).toEqual(true);
  });

  it('should keep a deeper train evaluation over a shallower train one', () => {
    expect(replacesEvaluation(evaluation('train', 12), evaluation('train', 16))).toEqual(false);
  });

  it('should store anything when nothing is cached', () => {
    expect(replacesEvaluation(evaluation('train', 12), undefined)).toEqual(true);
  });
});

function evaluation(source: Evaluation['source'], depth: number): Evaluation {
  return { cp: 10, depth, source };
}
