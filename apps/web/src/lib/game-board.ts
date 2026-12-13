import type { Epd } from '@chessbook/domain/chess/epd';
import { epdAfterLine, playSan } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { AnalysedMove } from '@chessbook/domain/games/analysed-move';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import { isFlagged, type MoveClassification } from '@chessbook/domain/games/move-classification';
import type { GameView } from './game-view';

export interface GameVariation {
  /** game plies before its first move */
  readonly fromPly: number;
  readonly moves: readonly Uci[];
}

/** What the game page's board shows. */
export interface GameBoardState {
  /** game plies shown; while in the variation, its `fromPly` */
  readonly ply: number;
  readonly variation?: GameVariation | undefined;
  /** variation moves shown, 0 = on the game */
  readonly variationPly: number;
  /** ply of the selected flagged move */
  readonly selected?: number | undefined;
}

/** The classification glyph on the destination square of the game move shown. */
export interface GameBoardBadge {
  readonly square: string;
  readonly classification: 'inaccuracy' | 'mistake' | 'blunder';
}

/** An arrow on the game board (a `BoardArrow` of the chessboard). */
export interface GameBoardArrow {
  readonly from: string;
  readonly to: string;
  readonly brush: 'red' | 'green';
}

/** The board at `ply`, no variation, nothing selected. */
export function boardAtPly(ply: number): GameBoardState {
  return { ply, variationPly: 0 };
}

/** The game at `ply`, keeping the variation listed, nothing selected. */
export function showGamePly(board: GameBoardState, ply: number): GameBoardState {
  return boardAtPly(ply);
}

/** The variation after `variationPly` of its moves (clamped to 1..length). */
export function showVariationPly(board: GameBoardState, variationPly: number): GameBoardState {
  return board;
}

/** The game at the variation's `fromPly`. */
export function backToGame(board: GameBoardState): GameBoardState {
  return board;
}

/** Before the flagged move, selected, keeping the variation. */
export function boardAtFlag(board: GameBoardState, flag: FlaggedMove): GameBoardState {
  return { ply: flag.ply, variationPly: 0, selected: flag.ply };
}

/** After the flagged move with the refutation as the variation, shown at its end. */
export function boardWithRefutation(moves: readonly Uci[], flag: FlaggedMove): GameBoardState {
  const refutation = refutationLine(moves, flag);
  return {
    ply: flag.ply + 1,
    variation: { fromPly: flag.ply + 1, moves: refutation },
    variationPly: refutation.length,
    selected: flag.ply,
  };
}

/** Plays `played` from the position shown, showing its first move. */
export function playOnBoard(moves: readonly Uci[], board: GameBoardState, played: readonly Uci[]): GameBoardState {
  return board;
}

/** The moves on the board: the game's up to `ply`, then the variation's shown moves. */
export function boardLine(moves: readonly Uci[], board: GameBoardState): Uci[] {
  return [...moves.slice(0, board.ply), ...(board.variation?.moves.slice(0, board.variationPly) ?? [])];
}

/** The navigation path: the game, or the game to the variation's start then the variation. */
export function boardPath(
  board: GameBoardState,
  gameLength: number,
): { readonly ply: number; readonly maxPly: number } {
  return { ply: board.ply, maxPly: gameLength };
}

/** The board at `pathPly` of `boardPath`: at or before `fromPly` on the game, after it in the variation. */
export function boardAtPathPly(board: GameBoardState, pathPly: number): GameBoardState {
  return board;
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
  if (board.variationPly > 0) return [];
  const selected = flagged.find((flag) => flag.ply === board.selected);
  if (selected && board.ply === selected.ply) return [arrow(selected.uci, 'red'), arrow(selected.bestUci, 'green')];
  if (board.selected === undefined && board.ply === view.startPly) {
    return view.arrows.map(({ from, to, tone }) => ({ from, to, brush: tone === 'played' ? 'red' : 'green' }));
  }
  return [];
}

/** Classification glyphs of both sides' flagged moves by the ply after them, as the move list takes them. */
export function moveAnnotations(analysed: readonly AnalysedMove[]): Map<number, MoveClassification> {
  return new Map(
    analysed.flatMap(({ classification }, index) =>
      classification && isFlagged(classification) ? [[index + 1, classification] as const] : [],
    ),
  );
}

/** The badge of the game move shown, when it is flagged. */
export function boardBadge(
  board: GameBoardState,
  moves: readonly Uci[],
  analysed: readonly AnalysedMove[],
): GameBoardBadge | undefined {
  return undefined;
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
