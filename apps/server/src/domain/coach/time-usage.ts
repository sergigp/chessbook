import { formatSeconds } from './clock-phrases';

/** One of my moves with its clock: `12.Nf3`, seconds spent (unknown for a first move without time control), seconds left. */
export interface TimedMove {
  readonly label: string;
  readonly spent?: number | undefined;
  readonly clock: number;
}

const HEADER =
  "The user's think time on each of their moves (time spent, then clock left after the move); use it for questions about time or the clock:";
const LONGEST_THINKS = 3;

/** The think-time block of the chat prompt, undefined without timed moves. */
export function timeUsageFacts(moves: readonly TimedMove[]): string | undefined {
  const last = moves.at(-1);
  if (!last) return undefined;
  const thinks = moves.flatMap(({ label, spent }) => (spent === undefined ? [] : [{ label, spent }]));
  const left = `${formatSeconds(last.clock)} left after the last move.`;
  const listed = [HEADER, moves.map(moveText).join(', ')];
  if (thinks.length === 0) return [...listed, left].join('\n');
  const longest = thinks.toSorted((a, b) => b.spent - a.spent).slice(0, LONGEST_THINKS);
  const average = thinks.reduce((total, { spent }) => total + spent, 0) / thinks.length;
  return [
    ...listed,
    `Longest thinks: ${longest.map(({ label, spent }) => `${label} ${formatSeconds(spent)}`).join(', ')}.`,
    `Average ${formatSeconds(average)} per move; ${left}`,
  ].join('\n');
}

/** `2.Nf3 13s (2m45s left)`, without the time spent when unknown. */
function moveText({ label, spent, clock }: TimedMove): string {
  const took = spent === undefined ? '' : ` ${formatSeconds(spent)}`;
  return `${label}${took} (${formatSeconds(clock)} left)`;
}
