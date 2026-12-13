import type { Score } from '@chessbook/domain/chess/score';
import type { Side } from '@chessbook/domain/chess/side';
import type { SideScore } from './engine-analysis';

/** A side-to-move score seen from White. */
export function whiteScore(score: SideScore, toMove: Side): Score {
  const sign = toMove === 'white' ? 1 : -1;
  // + 0 turns -0 into 0
  return 'mate' in score ? { mate: sign * score.mate + 0 } : { cp: sign * score.cp + 0 };
}
