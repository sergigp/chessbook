import { moveNumberLabel } from '@chessbook/domain/chess/move-number';

/** A half-move cell in the move list. `ply` is the ply count *after* the move (1 = after White's first move). */
export interface MoveCell {
  readonly san: string;
  readonly ply: number;
  /** the `＿` slot for the move being asked */
  readonly placeholder: boolean;
}

/** One numbered row: `1. e4 e5`. A row starting with Black's move has `white` undefined (`1… e5`). */
export interface MoveRow {
  readonly moveNumber: number;
  readonly white?: MoveCell;
  readonly black?: MoveCell;
}

/** A variation move in the move list: `2…Nf6`, `3.d3`, or bare `Nc6` inside a row. */
export interface VariationCell {
  readonly label: string;
  readonly san: string;
  /** variation plies up to and including it (1 = its first move) */
  readonly ply: number;
}

export const PLACEHOLDER_SAN = '＿';

/**
 * Pairs SAN moves into numbered rows.
 * @param sans moves from `startPly` on
 * @param options.placeholder append a `＿` cell for the next move
 * @param options.startPly ply of the position the moves start from (0 = initial position)
 */
export function toMoveRows(
  sans: readonly string[],
  options: { placeholder?: boolean; startPly?: number } = {},
): MoveRow[] {
  const startPly = options.startPly ?? 0;
  const cells: MoveCell[] = [
    ...sans.map((san, index) => ({ san, ply: startPly + index + 1, placeholder: false })),
    ...(options.placeholder ? [{ san: PLACEHOLDER_SAN, ply: startPly + sans.length + 1, placeholder: true }] : []),
  ];
  return cells.reduce<MoveRow[]>((rows, cell) => {
    const moveNumber = Math.ceil(cell.ply / 2);
    const isWhite = cell.ply % 2 === 1;
    const last = rows.at(-1);
    if (!isWhite && last && last.moveNumber === moveNumber && !last.black) {
      return [...rows.slice(0, -1), { ...last, black: cell }];
    }
    return [...rows, isWhite ? { moveNumber, white: cell } : { moveNumber, black: cell }];
  }, []);
}

/** The moves of a variation starting after `fromPly` game plies. */
export function variationCells(sans: readonly string[], fromPly: number): VariationCell[] {
  return sans.map((san, index) => {
    const ply = fromPly + index;
    const numbered = index === 0 || ply % 2 === 0;
    return { san, ply: index + 1, label: numbered ? `${moveNumberLabel(ply)}${san}` : san };
  });
}

/** Index of the row the variation follows: the row of the move it replaces, else the last. */
export function variationRowIndex(rows: readonly MoveRow[], fromPly: number): number {
  const replaced = fromPly + 1;
  const index = rows.findIndex((row) => row.white?.ply === replaced || row.black?.ply === replaced);
  return index === -1 ? rows.length - 1 : index;
}
