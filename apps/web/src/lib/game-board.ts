import type { Epd } from '@chessbook/domain/chess/epd';
import { epdAfterLine, playSan } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { AnalysedMove } from '@chessbook/domain/games/analysed-move';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import { isFlagged, type MoveClassification } from '@chessbook/domain/games/move-classification';
import type { CoachMoveTarget } from './coach-moves';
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
  /** the variation is one from a coach text: drawn with an arrow per move */
  readonly fromText?: boolean | undefined;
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
  readonly brush: 'red' | 'green' | 'blue';
}

/** The board at `ply`, no variation, nothing selected. */
export function boardAtPly(ply: number): GameBoardState {
  return { ply, variationPly: 0 };
}

/** The game at `ply`, keeping the variation listed, nothing selected. */
export function showGamePly(board: GameBoardState, ply: number): GameBoardState {
  return { ply, variation: board.variation, variationPly: 0 };
}

/** The variation after `variationPly` of its moves (clamped to 1..length). */
export function showVariationPly(board: GameBoardState, variationPly: number): GameBoardState {
  const { variation } = board;
  if (!variation) return board;
  const clamped = Math.min(Math.max(variationPly, 1), variation.moves.length);
  return { ply: variation.fromPly, variation, variationPly: clamped };
}

/** The game at the variation's `fromPly`, the open flag kept. */
export function backToGame(board: GameBoardState): GameBoardState {
  const { variation, selected } = board;
  return variation ? { ...showGamePly(board, variation.fromPly), selected } : board;
}

/** Before the flagged move, selected, keeping the variation. */
export function boardAtFlag(board: GameBoardState, flag: FlaggedMove): GameBoardState {
  return { ply: flag.ply, variation: board.variation, variationPly: 0, selected: flag.ply };
}

/** Opens `flag`, or closes it when it is the open one (the board stays). */
export function toggleFlag(board: GameBoardState, flag: FlaggedMove): GameBoardState {
  return board.selected === flag.ply ? { ...board, selected: undefined } : boardAtFlag(board, flag);
}

/** After the flagged move with the refutation as the variation, shown at its end; leading game moves follow the game. */
export function boardWithRefutation(moves: readonly Uci[], flag: FlaggedMove): GameBoardState {
  const refutation = refutationLine(moves, flag);
  const shared = sharedPlies(refutation, moves.slice(flag.ply + 1));
  const fromPly = flag.ply + 1 + shared;
  const rest = refutation.slice(shared);
  return {
    ply: fromPly,
    ...(rest.length > 0 && { variation: { fromPly, moves: rest } }),
    variationPly: rest.length,
    selected: flag.ply,
  };
}

/**
 * Plays `played` from the position shown, showing its first move: on the game, moves equal to the game's next follow
 * it; at the variation's `fromPly`, a first move off the game equal to the variation's first enters the variation and
 * the rest plays on in it; otherwise the rest starts a new variation; in the variation, the same next move keeps it,
 * another replaces its rest.
 */
export function playOnBoard(moves: readonly Uci[], board: GameBoardState, played: readonly Uci[]): GameBoardState {
  if (played.length === 0) return board;
  const next = board.variationPly === 0 ? playOnGame(moves, board, played) : playInVariation(board, played);
  return board.selected === undefined ? next : { ...next, selected: board.selected };
}

/** The board a coach-text move points at: the game at its ply, or its variation shown to the end. */
export function boardAtTarget(target: CoachMoveTarget): GameBoardState {
  if (target.kind === 'ply') return boardAtPly(target.ply);
  const variation = { fromPly: target.ply, moves: target.moves };
  return { ply: target.ply, variation, variationPly: target.moves.length, fromText: true };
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
  const { variation, variationPly } = board;
  if (!variation || variationPly === 0) return { ply: board.ply, maxPly: gameLength };
  return { ply: variation.fromPly + variationPly, maxPly: variation.fromPly + variation.moves.length };
}

/** The board at `pathPly` of `boardPath`: at or before `fromPly` on the game, after it in the variation. */
export function boardAtPathPly(board: GameBoardState, pathPly: number): GameBoardState {
  const { variation, variationPly } = board;
  if (!variation || variationPly === 0 || pathPly <= variation.fromPly) return showGamePly(board, pathPly);
  return showVariationPly(board, pathPly - variation.fromPly);
}

/**
 * The selected flagged move (red) and the best one (green) before it is played; when the page opens, the off-book
 * arrows; an arrow per move of a variation from a coach text; nothing otherwise.
 */
export function boardArrows(
  board: GameBoardState,
  flagged: readonly FlaggedMove[],
  view: Pick<GameView, 'startPly' | 'arrows'>,
): GameBoardArrow[] {
  if (board.fromText && board.variation) {
    return board.variation.moves.slice(0, board.variationPly).map((uci) => arrow(uci, 'blue'));
  }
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
  if (board.variationPly > 0) return undefined;
  const classification = analysed[board.ply - 1]?.classification;
  const uci = moves[board.ply - 1];
  if (!uci || !isBadge(classification)) return undefined;
  return { square: uci.slice(2, 4), classification };
}

/** The refutation's moves (UCI) from the position after the flagged move, up to the first illegal one. */
export function refutationLine(moves: readonly Uci[], flag: FlaggedMove): Uci[] {
  const epd = epdAfterLine(moves.slice(0, flag.ply + 1));
  return epd ? playedSans(epd, flag.facts.refutation) : [];
}

function playOnGame(moves: readonly Uci[], board: GameBoardState, played: readonly Uci[]): GameBoardState {
  const shared = sharedPlies(played, moves.slice(board.ply));
  const rest = played.slice(shared);
  const ply = shared === 0 ? board.ply : board.ply + 1;
  if (rest.length === 0) return showGamePly(board, ply);
  const fromPly = board.ply + shared;
  const { variation } = board;
  const enters = variation?.fromPly === fromPly && variation.moves[0] === rest[0];
  // entering plays on from the variation's start, keeping or replacing as inside it
  const next = enters ? playInVariation(board, rest).variation : { fromPly, moves: rest };
  return { ply, variation: next, variationPly: shared === 0 ? 1 : 0 };
}

function playInVariation(board: GameBoardState, played: readonly Uci[]): GameBoardState {
  const { variation, variationPly } = board;
  if (!variation) return board;
  const keeps = played.length === 1 && variation.moves[variationPly] === played[0];
  const moves = keeps ? variation.moves : [...variation.moves.slice(0, variationPly), ...played];
  return { ply: variation.fromPly, variation: { ...variation, moves }, variationPly: variationPly + 1 };
}

/** How many leading moves of `line` are those of `other`. */
function sharedPlies(line: readonly Uci[], other: readonly Uci[]): number {
  const differs = line.findIndex((move, index) => other[index] !== move);
  return differs === -1 ? line.length : differs;
}

function isBadge(classification: MoveClassification | undefined): classification is GameBoardBadge['classification'] {
  return isFlagged(classification);
}

function arrow(uci: string, brush: GameBoardArrow['brush']): GameBoardArrow {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), brush };
}

function playedSans(epd: Epd, [san, ...rest]: readonly string[]): Uci[] {
  const played = san === undefined ? undefined : playSan(epd, san);
  return played ? [played.uci, ...playedSans(played.epdAfter, rest)] : [];
}
