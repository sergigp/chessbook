import type { PlyClock } from '@chessbook/domain/games/ply-clock';
import { formatSpent } from './clock-format';

export interface MoveTime {
  /** `22s` */
  readonly label: string;
  /** 0–1 of the game's longest move */
  readonly share: number;
}

export function moveTimes(clocks: readonly PlyClock[] | undefined): (MoveTime | undefined)[] {
  const longest = Math.max(0, ...(clocks ?? []).map(({ spent }) => spent ?? 0));
  return (clocks ?? []).map(({ spent }) =>
    spent === undefined ? undefined : { label: formatSpent(spent), share: longest === 0 ? 0 : spent / longest },
  );
}
