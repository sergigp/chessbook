import type { Line } from '@chessbook/domain/chess/line';
import type { GameListItem } from '@chessbook/domain/games/game-list-item';

export interface GameArrow {
  readonly from: string;
  readonly to: string;
  readonly tone: 'played' | 'expected';
}

export interface GameView {
  /** plies shown on the board when the page opens */
  readonly startPly: number;
  readonly arrows: readonly GameArrow[];
  readonly repertoireId?: string | undefined;
  /** mistake: the moves before my deviating move */
  readonly practiceLine?: Line | undefined;
  /** gap: the moves up to and including the opponent's unanswered move */
  readonly buildLine?: Line | undefined;
}

export function gameView(game: GameListItem): GameView {
  return { startPly: 0, arrows: [] };
}
