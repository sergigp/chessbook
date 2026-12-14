import { START_EPD } from '@chessbook/domain/chess/epd';
import { moveNumberLabel } from '@chessbook/domain/chess/move-number';
import { epdAfterLine } from '@chessbook/domain/chess/position';
import { sanLine } from '@chessbook/domain/chess/san-line';
import type { Score } from '@chessbook/domain/chess/score';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { AnalysedMove } from '@chessbook/domain/games/analysed-move';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { TrainGrade } from '@chessbook/domain/train/train-grade';
import { CLASSIFICATION_GLYPHS } from './analysis-labels';
import { formatPawns } from './engine-score';
import type { GameVariation } from './game-board';
import { gradeTrainMove } from './train-grade';

export type YourLineVerdict =
  | { readonly kind: 'graded'; readonly grade: TrainGrade; readonly text: string }
  | { readonly kind: 'checking' }
  | { readonly kind: 'unavailable' }
  /** no stored score for the game position */
  | { readonly kind: 'unknown' };

export interface YourLineInput {
  readonly moves: readonly Uci[];
  readonly result: GameAnalysisResult | undefined;
  readonly variation: GameVariation;
  /** engine score of the position after the variation's first move, once at depth ≥ 12 */
  readonly firstMoveScore: Score | undefined;
  readonly engineAvailable: boolean;
}

const GRADE_LABELS: Readonly<Record<TrainGrade, string>> = {
  best: 'Best move.',
  good: 'Good move.',
  inaccuracy: 'Inaccuracy.',
  mistake: 'Mistake.',
};

/** `43. Kg1 instead of 43. h5??` */
export function yourLineTitle(
  moves: readonly Uci[],
  sans: readonly string[],
  analysed: readonly AnalysedMove[] | undefined,
  { fromPly, moves: [first] }: GameVariation,
): string {
  const epd = epdAfterLine(moves.slice(0, fromPly)) ?? START_EPD;
  const number = moveNumberLabel(fromPly);
  const mine = `${number} ${first ? (sanLine(epd, [first])[0] ?? first) : ''}`;
  const gameSan = sans[fromPly];
  if (gameSan === undefined) return mine;
  const classification = analysed?.[fromPly]?.classification;
  const glyph = (classification && CLASSIFICATION_GLYPHS[classification]) ?? '';
  return `${mine} instead of ${number} ${gameSan}${glyph}`;
}

/** Train's grade of my first variation move, against the stored best score of the position it was played from. */
export function yourLineVerdict({
  moves,
  result,
  variation,
  firstMoveScore,
  engineAvailable,
}: YourLineInput): YourLineVerdict {
  const { fromPly } = variation;
  const [uci] = variation.moves;
  const position = result?.positions[fromPly];
  if (!position || !uci) return { kind: 'unknown' };
  const isBest = uci === position.bestUci;
  const myScore = firstMoveScore ?? (isBest ? position.score : undefined);
  const grade = gradeTrainMove({
    kind: 'ordinary',
    side: fromPly % 2 === 0 ? 'white' : 'black',
    uci,
    solutionUci: position.bestUci ?? '',
    repertoireUcis: [],
    bestScore: position.score,
    moveScore: myScore,
  });
  if (!grade || !myScore) return { kind: engineAvailable ? 'checking' : 'unavailable' };
  const solved = grade === 'best' || grade === 'good';
  const mine = `${solved ? 'Keeps' : 'Drops to'} ${formatPawns(myScore)}`;
  const gameScore = fromPly < moves.length ? result.positions[fromPly + 1]?.score : undefined;
  const dropped = result.moves[fromPly]?.classification;
  const verb = dropped && CLASSIFICATION_GLYPHS[dropped] ? 'dropped to' : 'kept';
  const game = gameScore ? `; the game move ${verb} ${formatPawns(gameScore)}` : '';
  return { kind: 'graded', grade, text: `${GRADE_LABELS[grade]} ${mine}${game}.` };
}
