import { coachTextParts, type CoachGame, type CoachTextPart } from '../../lib/coach-moves';
import { boardAtTarget, type GameBoardState } from '../../lib/game-board';
import styles from './games.module.css';

/** What makes the moves of a coach text interactive: the game they are read against and the board they drive. */
export interface CoachMoves {
  readonly game: CoachGame;
  /** shows the board while a move is hovered or focused; undefined when it is left */
  readonly onPreview: (board: GameBoardState | undefined) => void;
  readonly onSelect: (board: GameBoardState) => void;
}

/** A text with its numbered moves as buttons: hover previews the position, click keeps it. */
export function CoachMoveText({ text, moves }: { readonly text: string; readonly moves: CoachMoves }) {
  return <CoachMoveParts parts={coachTextParts(text, moves.game)} moves={moves} />;
}

/** Text parts already resolved against the game, their moves as buttons (see `CoachMoveText`). */
export function CoachMoveParts({
  parts,
  moves,
}: {
  readonly parts: readonly CoachTextPart[];
  readonly moves: CoachMoves;
}) {
  return parts.map((part, index) =>
    part.kind === 'text' ? (
      part.text
    ) : (
      <button
        key={index}
        type="button"
        className={styles.move}
        onMouseEnter={() => moves.onPreview(boardAtTarget(part.target))}
        onMouseLeave={() => moves.onPreview(undefined)}
        onFocus={() => moves.onPreview(boardAtTarget(part.target))}
        onBlur={() => moves.onPreview(undefined)}
        onClick={() => moves.onSelect(boardAtTarget(part.target))}
      >
        {part.text}
      </button>
    ),
  );
}
