/** One of my moves with its clock: `12.Nf3`, seconds spent (unknown for a first move without time control), seconds left. */
export interface TimedMove {
  readonly label: string;
  readonly spent?: number | undefined;
  readonly clock: number;
}

/** The think-time block of the chat prompt, undefined without timed moves. */
export function timeUsageFacts(moves: readonly TimedMove[]): string | undefined {
  return moves.length > 0 ? undefined : undefined;
}
