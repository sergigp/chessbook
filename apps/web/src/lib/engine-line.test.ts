import { describe, expect, it } from 'vitest';
import { epdAfter } from '../test-support/factories';
import { formatEngineLine, formatFigurineLine } from './engine-line';

const afterE5 = epdAfter('1.e4 e5');

describe('engine line', () => {
  it('should number a line from White', () => {
    expect(formatEngineLine(afterE5, ['g1f3', 'b8c6', 'f1b5'], 2)).toEqual('2.Nf3 Nc6 3.Bb5');
  });

  it('should number a line from Black', () => {
    expect(formatEngineLine(epdAfter('1.e4 e5 2.Ke2'), ['d7d5', 'e4d5', 'd8d5'], 3)).toEqual('2…d5 3.exd5 Qxd5');
  });

  it('should stop after the plies asked', () => {
    expect(formatEngineLine(afterE5, ['g1f3', 'b8c6', 'f1b5'], 2, 2)).toEqual('2.Nf3 Nc6');
  });

  it('should stop at an illegal move', () => {
    expect(formatEngineLine(afterE5, ['g1f3', 'e2e4', 'b1c3'], 2)).toEqual('2.Nf3');
  });

  it('should number a line with piece icons', () => {
    expect(formatFigurineLine(epdAfter('1.e4 e5'), ['g1f3', 'b8c6', 'f1b5'], 2)).toEqual('2.♘f3 ♞c6 3.♗b5');
  });

  it('should stop a line with piece icons after the plies asked', () => {
    expect(formatFigurineLine(afterE5, ['g1f3', 'b8c6', 'f1b5'], 2, 2)).toEqual('2.♘f3 ♞c6');
  });
});
