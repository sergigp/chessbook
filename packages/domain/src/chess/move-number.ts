/**
 * `10.` before a White move, `10…` before a Black one; `ply` is the 0-based index of the move.
 * `blackMark` follows the number of a Black move (`'...'` where plain ASCII is wanted).
 */
export function moveNumberLabel(ply: number, blackMark = '…'): string {
  return `${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? '.' : blackMark}`;
}
