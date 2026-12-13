import type { GameId } from '../games/game-id';

/** One unit of background work. */
export interface Job {
  /** for logs, e.g. `analyse lichess:abc` */
  readonly label: string;
  /** the game this job analyses with the engine, for the analysis status */
  readonly analysing?: GameId | undefined;
  run(): Promise<void>;
}

/** Where jobs come from; asked in priority order every time the worker looks for work. */
export interface JobSource {
  next(): Promise<Job | undefined>;
}
