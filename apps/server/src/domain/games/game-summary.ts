import type { Game } from './game';

/** A stored game without its PGN and review, for queues and counts. */
export type GameSummary = Pick<Game, 'id' | 'source' | 'playedAt' | 'mySide' | 'white' | 'black'>;
