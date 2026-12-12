import { describe, expect, it } from 'vitest';
import { gradeTrainMove, positionGrade, type MoveToGrade } from './train-grade';

/** win chances from a best score of 0 (50): cp -5 loses 0.5, -40 3.7, -80 7.3, -200 17.6 */
const move: MoveToGrade = {
  kind: 'blunder',
  side: 'white',
  uci: 'b1c3',
  solutionUci: 'g1f3',
  repertoireUcis: [],
  bestScore: { cp: 0 },
};

describe('train grade', () => {
  it('should grade the solution move best', () => {
    expect(gradeTrainMove({ ...move, uci: 'g1f3' })).toEqual('best');
  });

  it('should grade a loss under one best', () => {
    expect(gradeTrainMove({ ...move, moveScore: { cp: -5 } })).toEqual('best');
  });

  it('should grade a loss under five good', () => {
    expect(gradeTrainMove({ ...move, moveScore: { cp: -40 } })).toEqual('good');
  });

  it('should grade a loss under ten an inaccuracy', () => {
    expect(gradeTrainMove({ ...move, moveScore: { cp: -80 } })).toEqual('inaccuracy');
  });

  it('should grade a larger loss a mistake', () => {
    expect(gradeTrainMove({ ...move, moveScore: { cp: -200 } })).toEqual('mistake');
  });

  it("should grade from black's side", () => {
    expect(gradeTrainMove({ ...move, side: 'black', moveScore: { cp: 200 } })).toEqual('mistake');
  });

  it('should grade opening moves by the repertoire', () => {
    const opening: MoveToGrade = { ...move, kind: 'opening', repertoireUcis: ['g1f3', 'f1b5'] };

    expect([gradeTrainMove({ ...opening, uci: 'f1b5' }), gradeTrainMove(opening)]).toEqual(['best', 'mistake']);
  });

  it('should need a score for an unknown move', () => {
    expect(gradeTrainMove(move)).toBeUndefined();
  });

  it('should grade a position by its failing step', () => {
    expect([
      positionGrade(['best', 'inaccuracy']),
      positionGrade(['good', 'best']),
      positionGrade(['best', 'best']),
    ]).toEqual(['inaccuracy', 'good', 'best']);
  });
});
