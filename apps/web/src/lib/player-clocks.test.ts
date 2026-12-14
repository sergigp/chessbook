import { describe, expect, it } from 'vitest';
import { playerClocks } from './player-clocks';

const CLOCKS = [
  { clock: 599, spent: 1 },
  { clock: 598, spent: 2 },
  { clock: 590, spent: 9 },
];
const CONTROL = { baseSeconds: 600, incrementSeconds: 0 };

describe('playerClocks', () => {
  it('should give each side its clock after its latest move', () => {
    expect(playerClocks(CLOCKS, CONTROL, 3, 'black')).toEqual({ white: 590, black: 598 });
  });

  it('should give the base time before a side moved', () => {
    expect(playerClocks(CLOCKS, CONTROL, 1, 'black')).toEqual({ white: 599, black: 600 });
  });

  it('should give my time spent only when the latest move is mine', () => {
    expect([2, 3].map((ply) => playerClocks(CLOCKS, CONTROL, ply, 'white').mySpent)).toEqual([undefined, 9]);
  });

  it('should give no clocks without readings', () => {
    expect(playerClocks(undefined, CONTROL, 2, 'white')).toEqual({});
  });

  it('should skip a move without a reading', () => {
    expect(playerClocks([...CLOCKS, {}, {}], CONTROL, 5, 'black')).toEqual({ white: 590, black: 598 });
  });

  it('should give my time spent as Black after my move', () => {
    expect(playerClocks(CLOCKS, CONTROL, 2, 'black')).toEqual({ white: 599, black: 598, mySpent: 2 });
  });

  it('should give no clock before a move without a clock control', () => {
    expect(playerClocks([{}], undefined, 1, 'black')).toEqual({});
  });
});
