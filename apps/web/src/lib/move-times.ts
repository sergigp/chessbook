import type { PlyClock } from '@chessbook/domain/games/ply-clock';

export interface MoveTime {
  /** `22s` */
  readonly label: string;
  /** 0–1 of the game's longest move */
  readonly share: number;
}

export function moveTimes(clocks: readonly PlyClock[] | undefined): (MoveTime | undefined)[] {
  return [];
}
