import { parseComment, parsePgn } from 'chessops/pgn';

/** Starting time and increment of a sudden-death clock, in seconds. */
export interface ClockControl {
  readonly baseSeconds: number;
  readonly incrementSeconds: number;
}

/** `%clk` of each main-line move in seconds (keyed by the number of plies after which it holds), absent where missing. */
export function pgnClocks(pgn: string): ReadonlyMap<number, number> {
  const moves = [...(parsePgn(pgn)[0]?.moves.mainline() ?? [])];
  return new Map(
    moves.flatMap((move, index) => {
      const clock = (move.comments ?? []).map((comment) => parseComment(comment).clock).find((c) => c !== undefined);
      return clock === undefined ? [] : [[index + 1, clock] as const];
    }),
  );
}

/** `TimeControl` header as base + increment (`600+5`); undefined for `-`, `?`, correspondence (`1/259200`) or none. */
export function pgnClockControl(pgn: string): ClockControl | undefined {
  return clockControlOf(parsePgn(pgn)[0]?.headers.get('TimeControl'));
}

/** A `TimeControl` header value as base + increment; undefined as in {@link pgnClockControl}. */
export function clockControlOf(timeControl: string | undefined): ClockControl | undefined {
  const value = timeControl?.trim();
  const match = value === undefined ? null : /^(\d+(?:\.\d+)?)(?:\+(\d+(?:\.\d+)?))?$/.exec(value);
  if (!match?.[1]) return undefined;
  const baseSeconds = Number(match[1]);
  return baseSeconds > 0 ? { baseSeconds, incrementSeconds: Number(match[2] ?? 0) } : undefined;
}
