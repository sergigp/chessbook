import type { Epd } from '@chessbook/domain/chess/epd';
import { epdAfterLine, playSan } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';
import type { GameView } from './game-view';

/** What the game page's board shows. */
export interface GameBoardState {
  /** plies of the game shown */
  readonly ply: number;
  /** moves played on from there (a refutation being shown) */
  readonly preview: readonly Uci[];
  /** ply of the selected flagged move */
  readonly selected?: number | undefined;
}

/** An arrow on the game board (a `BoardArrow` of the chessboard). */
export interface GameBoardArrow {
  readonly from: string;
  readonly to: string;
  readonly brush: 'red' | 'green';
}

/** The board at `ply`, nothing previewed or selected. */
export function boardAtPly(ply: number): GameBoardState {
  return { ply, preview: [] };
}

/** The board just before the flagged move, with it selected. */
export function boardAtFlag(flag: FlaggedMove): GameBoardState {
  return { ply: flag.ply, preview: [], selected: flag.ply };
}

/** The board after the flagged move, stepping through its refutation, with it selected. */
export function boardWithRefutation(moves: readonly Uci[], flag: FlaggedMove): GameBoardState {
  return { ply: flag.ply + 1, preview: refutationLine(moves, flag), selected: flag.ply };
}

/** The moves on the board: the game's up to `ply`, then the preview. */
export function boardLine(moves: readonly Uci[], board: GameBoardState): Uci[] {
  return [...moves.slice(0, board.ply), ...board.preview];
}

/**
 * The selected flagged move (red) and the best one (green) before it is played; when the page opens, the off-book
 * arrows; nothing otherwise.
 */
export function boardArrows(
  board: GameBoardState,
  flagged: readonly FlaggedMove[],
  view: Pick<GameView, 'startPly' | 'arrows'>,
): GameBoardArrow[] {
  if (board.preview.length > 0) return [];
  const selected = flagged.find((flag) => flag.ply === board.selected);
  if (selected && board.ply === selected.ply) return [arrow(selected.uci, 'red'), arrow(selected.bestUci, 'green')];
  if (board.selected === undefined && board.ply === view.startPly) {
    return view.arrows.map(({ from, to, tone }) => ({ from, to, brush: tone === 'played' ? 'red' : 'green' }));
  }
  return [];
}

/** Classification of my flagged moves by the ply after them, as the move list takes it. */
export function moveAnnotations(flagged: readonly FlaggedMove[]): Map<number, MoveClassification> {
  return new Map(flagged.map((flag) => [flag.ply + 1, flag.classification]));
}

/** The refutation's moves (UCI) from the position after the flagged move, up to the first illegal one. */
export function refutationLine(moves: readonly Uci[], flag: FlaggedMove): Uci[] {
  const epd = epdAfterLine(moves.slice(0, flag.ply + 1));
  return epd ? playedSans(epd, flag.facts.refutation) : [];
}

function arrow(uci: string, brush: GameBoardArrow['brush']): GameBoardArrow {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), brush };
}

function playedSans(epd: Epd, [san, ...rest]: readonly string[]): Uci[] {
  const played = san === undefined ? undefined : playSan(epd, san);
  return played ? [played.uci, ...playedSans(played.epdAfter, rest)] : [];
}
