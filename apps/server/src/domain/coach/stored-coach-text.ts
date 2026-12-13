import type { CoachTextStatus } from '@chessbook/domain/games/coach-text-status';
import type { GameId } from '../games/game-id';

/** A coach text as stored: the summary (`ply` undefined) or the explanation of one of my moves. */
export interface StoredCoachText {
  readonly gameId: GameId;
  readonly ply?: number | undefined;
  readonly status: CoachTextStatus;
  readonly text?: string | undefined;
  readonly model?: string | undefined;
  readonly promptVersion: number;
  /** set when asked for through the API: such texts are written first */
  readonly requestedAt?: string | undefined;
  readonly error?: string | undefined;
  readonly updatedAt: string;
}
