import type { Side } from '@chessbook/domain/chess/side';
import type { CapturedMaterial, PieceRole } from '../../lib/captured-material';
import { formatClock, formatSpent } from '../../lib/clock-format';
import styles from './games.module.css';

export interface PlayerBarProps {
  readonly label: 'You' | 'Opponent';
  readonly name: string;
  readonly rating?: number | undefined;
  /** the side of this player */
  readonly side: Side;
  readonly material: CapturedMaterial;
  readonly clock?: number | undefined;
  /** spent on the move shown */
  readonly spent?: number | undefined;
}

const GLYPHS: Readonly<Record<PieceRole, string>> = { pawn: '♟', knight: '♞', bishop: '♝', rook: '♜', queen: '♛' };

/** A player above or below the board: name, rating, what they captured and their clock. */
export function PlayerBar({ label, name, rating, side, material, clock, spent }: PlayerBarProps) {
  const { captured, lead } = material;
  return (
    <div className={styles.player} role="group" aria-label={label}>
      <span className={styles.playerName}>{rating === undefined ? name : `${name} (${rating})`}</span>
      {captured.length > 0 && (
        <span
          className={styles.captured}
          data-side={side === 'white' ? 'black' : 'white'}
          title={`Captured: ${captured.join(', ')}`}
        >
          {captured.map((role) => GLYPHS[role]).join('')}
        </span>
      )}
      {lead > 0 && <span className={styles.hint}>+{lead}</span>}
      <span className={styles.playerClock}>
        {spent !== undefined && <span className={styles.hint}>{formatSpent(spent)} on this move</span>}
        {clock !== undefined && <span className={styles.clock}>{formatClock(clock)}</span>}
      </span>
    </div>
  );
}
