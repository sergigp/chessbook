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

export function gameView({ moves, offBook }: GameListItem): GameView {
  const end = { startPly: moves.length, arrows: [] };
  if (!offBook) return end;
  const { repertoireId } = offBook;
  switch (offBook.kind) {
    case 'in-book':
      return { ...end, repertoireId };
    case 'left':
      return { startPly: offBook.ply + 1, arrows: [], repertoireId };
    case 'gap':
      return { startPly: offBook.ply + 1, arrows: [], repertoireId, buildLine: moves.slice(0, offBook.ply + 1) };
    case 'mistake':
      return {
        startPly: offBook.ply,
        arrows: [
          ...moves.slice(offBook.ply, offBook.ply + 1).map((uci) => arrow(uci, 'played')),
          arrow(offBook.expectedUci, 'expected'),
        ],
        repertoireId,
        practiceLine: moves.slice(0, offBook.ply),
      };
    default: {
      const never: never = offBook;
      return never;
    }
  }
}

function arrow(uci: string, tone: GameArrow['tone']): GameArrow {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), tone };
}
