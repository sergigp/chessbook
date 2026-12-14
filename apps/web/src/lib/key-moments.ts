import { moveNumberLabel } from '@chessbook/domain/chess/move-number';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';
import type { PlyClock } from '@chessbook/domain/games/ply-clock';
import { winDrop } from '@chessbook/domain/games/win-drop';
import { CLASSIFICATION_GLYPHS } from './analysis-labels';
import { formatClock, formatSpent } from './clock-format';
import { formatPawns } from './engine-score';

export interface KeyMoment {
  readonly flag: FlaggedMove;
  /** `??` */
  readonly glyph: string;
  /** `43. h5` */
  readonly move: string;
  /** `best Kg1` */
  readonly best: string;
  /** `+4.1 → −3.8`, or the win-% drop `−18.3` */
  readonly evals: string;
  /** `1:37` */
  readonly clock?: string | undefined;
  /** `You played it in 2s with 1:37 left.` */
  readonly played?: string | undefined;
}

export interface KeyMomentGroup {
  /** blunder | mistake | inaccuracy */
  readonly classification: MoveClassification;
  /** `Blunders` */
  readonly title: string;
  /** game order */
  readonly moments: readonly KeyMoment[];
}

const SEVERITIES: readonly Pick<KeyMomentGroup, 'classification' | 'title'>[] = [
  { classification: 'blunder', title: 'Blunders' },
  { classification: 'mistake', title: 'Mistakes' },
  { classification: 'inaccuracy', title: 'Inaccuracies' },
];

export function keyMoments(result: GameAnalysisResult, clocks: readonly PlyClock[] | undefined): KeyMoment[] {
  return result.flagged.map((flag) => {
    const { clock, spent } = clocks?.[flag.ply] ?? {};
    const left = clock === undefined ? undefined : formatClock(clock);
    return {
      flag,
      glyph: CLASSIFICATION_GLYPHS[flag.classification] ?? '',
      move: `${moveNumberLabel(flag.ply)} ${flag.san}`,
      best: `best ${flag.bestSan}`,
      evals: evalsOf(flag, result),
      clock: left,
      played: playedNote(spent === undefined ? undefined : formatSpent(spent), left),
    };
  });
}

/** Blunders, then mistakes, then inaccuracies; empty groups left out. */
export function keyMomentGroups(moments: readonly KeyMoment[]): KeyMomentGroup[] {
  return SEVERITIES.map(({ classification, title }) => ({
    classification,
    title,
    moments: moments.filter((moment) => moment.flag.classification === classification),
  })).filter((group) => group.moments.length > 0);
}

function evalsOf(flag: FlaggedMove, { positions }: GameAnalysisResult): string {
  const before = positions[flag.ply]?.score;
  const after = positions[flag.ply + 1]?.score;
  return before && after ? `${formatPawns(before)} → ${formatPawns(after)}` : `−${winDrop(flag).toFixed(1)}`;
}

function playedNote(spent: string | undefined, left: string | undefined): string | undefined {
  if (spent === undefined && left === undefined) return undefined;
  return `You played it${spent ? ` in ${spent}` : ''}${left ? ` with ${left} left` : ''}.`;
}
