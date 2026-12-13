import { describe, expect, it } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { coachPiecesParts, coachTextParts, type CoachGame, type CoachTextPart } from './coach-moves';

const GAME: CoachGame = {
  moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'] as Uci[],
  sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5+'],
};

describe('coach moves', () => {
  it('should resolve a numbered white move of the game', () => {
    expect(coachTextParts('After 2.Nf3 you were fine, 2. Nf3 indeed.', GAME)).toEqual([
      text('After '),
      atPly('2.Nf3', 3),
      text(' you were fine, '),
      atPly('2. Nf3', 3),
      text(' indeed.'),
    ]);
  });

  it('should resolve a numbered black move with dots or an ellipsis', () => {
    expect(coachTextParts('1...e5 or 1…e5', GAME)).toEqual([atPly('1...e5', 2), text(' or '), atPly('1…e5', 2)]);
  });

  it('should resolve the moves following a numbered move', () => {
    expect(coachTextParts('1.e4 e5 2.Nf3 Nc6', GAME)).toEqual([
      atPly('1.e4', 1),
      text(' '),
      atPly('e5', 2),
      text(' '),
      atPly('2.Nf3', 3),
      text(' '),
      atPly('Nc6', 4),
    ]);
  });

  it('should ignore annotations and check marks', () => {
    expect(coachTextParts('2.Nf3!? then 3.Bb5?', GAME)).toEqual([
      atPly('2.Nf3!?', 3),
      text(' then '),
      atPly('3.Bb5?', 5),
    ]);
  });

  it('should turn a legal non-game move and its followers into one variation', () => {
    const target = { kind: 'variation', ply: 2, moves: ['f1c4', 'g8f6'] } as const;

    expect(coachTextParts('1...e5 2.Bc4 Nf6', GAME)).toEqual([
      atPly('1...e5', 2),
      text(' '),
      { kind: 'move', text: '2.Bc4', target },
      text(' '),
      { kind: 'move', text: 'Nf6', target },
    ]);
  });

  it('should end a variation at an illegal move', () => {
    expect(coachTextParts('2.Bc4 Qxh2', GAME)).toEqual([
      { kind: 'move', text: '2.Bc4', target: { kind: 'variation', ply: 2, moves: ['f1c4'] } },
      text(' Qxh2'),
    ]);
  });

  it('should leave unnumbered and illegal moves as text', () => {
    const unnumbered = 'Nf3 was strong, so was e4.';
    const illegal = '2.Qxh2 and 40.Nf3';

    expect([coachTextParts(unnumbered, GAME), coachTextParts(illegal, GAME)]).toEqual([
      [text(unnumbered)],
      [text(illegal)],
    ]);
  });

  it('should end a run at punctuation', () => {
    expect(coachTextParts('1.e4, e5 came next', GAME)).toEqual([atPly('1.e4', 1), text(', e5 came next')]);
  });

  it('should start a new run at a move number out of sequence', () => {
    expect(coachTextParts('1.e4 3.Bb5', GAME)).toEqual([atPly('1.e4', 1), text(' '), atPly('3.Bb5', 5)]);
  });

  it('should play a variation from right after the last game move but not from beyond it', () => {
    expect([coachTextParts('3...a6', GAME), coachTextParts('4...a6', GAME)]).toEqual([
      [{ kind: 'move', text: '3...a6', target: { kind: 'variation', ply: 5, moves: ['a7a6'] } }],
      [text('4...a6')],
    ]);
  });

  it('should match castling written with zeros', () => {
    const castling: CoachGame = {
      moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1'] as Uci[],
      sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O'],
    };

    expect(coachTextParts('4.0-0 was safe', castling)).toEqual([atPly('4.0-0', 7), text(' was safe')]);
  });

  it('should keep a run going across pieces and cut its parts back at their bounds', () => {
    const target = { kind: 'variation', ply: 3, moves: ['g8f6', 'f1c4', 'f8e7'] } as const;

    expect(coachPiecesParts(['Better was ', '2...Nf6', ' 3.Bc4 Be7'], GAME)).toEqual([
      [text('Better was ')],
      [{ kind: 'move', text: '2...Nf6', target }],
      [text(' '), { kind: 'move', text: '3.Bc4', target }, text(' '), { kind: 'move', text: 'Be7', target }],
    ]);
  });

  it('should cut a move written across two pieces into both', () => {
    expect(coachPiecesParts(['1.', 'e4 won'], GAME)).toEqual([[atPly('1.', 1)], [atPly('e4', 1), text(' won')]]);
  });

  it('should cut a move written across two pieces after other text', () => {
    expect(coachPiecesParts(['Then 1.', 'e4 won'], GAME)).toEqual([
      [text('Then '), atPly('1.', 1)],
      [atPly('e4', 1), text(' won')],
    ]);
  });
});

function text(value: string): CoachTextPart {
  return { kind: 'text', text: value };
}

function atPly(value: string, ply: number): CoachTextPart {
  return { kind: 'move', text: value, target: { kind: 'ply', ply } };
}
