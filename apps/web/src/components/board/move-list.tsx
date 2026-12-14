import { Fragment } from 'react';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';
import { CLASSIFICATION_GLYPHS } from '../../lib/analysis-labels';
import type { MoveTime } from '../../lib/move-times';
import { toMoveRows, variationCells, variationRowIndex, type MoveCell } from '../../lib/move-rows';
import styles from './move-list.module.css';

export interface MoveListProps {
  /** SAN of the line from the initial position (or from `startPly`) */
  readonly sans: readonly string[];
  /** ply currently on the board (0 = before the first move); that move is highlighted */
  readonly currentPly: number;
  /** jump to a ply; omit for a read-only list */
  readonly onSelectPly?: (ply: number) => void;
  /** append a `＿` slot for the move being asked (practice) */
  readonly placeholder?: boolean;
  /** opening name shown above the moves */
  readonly openingName?: string;
  /** ECO code shown before the opening name */
  readonly eco?: string;
  /** ply the line starts from, default 0 */
  readonly startPly?: number;
  /** classification of moves by the ply after them (1 = White's first move): flagged ones get `?!`, `?`, `??` */
  readonly annotations?: ReadonlyMap<number, MoveClassification>;
  /** time spent per move of the line, with a bar relative to the longest */
  readonly times?: readonly (MoveTime | undefined)[] | undefined;
  /** moves played off the line, shown after the move they replace */
  readonly variation?: MoveListVariation | undefined;
  /** `rows`: one move number per line, White's and Black's moves in columns; default `inline` */
  readonly layout?: 'inline' | 'rows';
}

export interface MoveListVariation {
  /** plies of the line before its first move */
  readonly fromPly: number;
  readonly sans: readonly string[];
  /** variation plies on the board (0 = none of them) */
  readonly currentPly: number;
  readonly onSelectPly: (ply: number) => void;
}

/**
 * Numbered move list, inline (`1. e4 e5 2. Nf3 ＿`) or one move number per line, with the opening name above it.
 *
 * @example <MoveList sans={['e4', 'e5', 'Nf3']} currentPly={ply} onSelectPly={setPly} openingName="King's Knight Opening" />
 */
export function MoveList({
  sans,
  currentPly,
  onSelectPly,
  placeholder,
  openingName,
  eco,
  startPly,
  annotations,
  times,
  variation,
  layout = 'inline',
}: MoveListProps) {
  const rows = toMoveRows(sans, { placeholder, startPly });
  const cell = (move: MoveCell | undefined) => {
    if (!move) return <span className={styles.ellipsis}>…</span>;
    if (move.placeholder) {
      return (
        <span className={styles.placeholder} aria-label="Your move">
          {move.san}
        </span>
      );
    }
    const current = move.ply === currentPly;
    const classification = annotations?.get(move.ply);
    const glyph = classification && CLASSIFICATION_GLYPHS[classification];
    const text = glyph ? (
      <>
        {move.san}
        <span className={styles.glyph} data-classification={classification}>
          {glyph}
        </span>
      </>
    ) : (
      move.san
    );
    const time = times?.[move.ply - 1];
    return (
      <>
        {onSelectPly ? (
          <button
            type="button"
            className={styles.move}
            aria-current={current ? 'step' : undefined}
            onClick={() => onSelectPly(move.ply)}
          >
            {text}
          </button>
        ) : (
          <span className={styles.move} aria-current={current ? 'step' : undefined}>
            {text}
          </span>
        )}
        {time && (
          <span className={styles.time} data-testid="move-time">
            {time.label}
            <span className={styles.timeBar} style={{ width: `${Math.round(time.share * 100)}%` }} />
          </span>
        )}
      </>
    );
  };
  const variationAt = variation && variationRowIndex(rows, variation.fromPly);
  const line = variation && (
    <li className={styles.variation} aria-label="Variation">
      {variationCells(variation.sans, variation.fromPly).map((move) => (
        <button
          key={move.ply}
          type="button"
          className={styles.move}
          aria-current={move.ply === variation.currentPly ? 'step' : undefined}
          onClick={() => variation.onSelectPly(move.ply)}
        >
          {move.label}
        </button>
      ))}
    </li>
  );
  return (
    <div className={styles.root}>
      {openingName && (
        <p className={styles.opening}>
          {eco && <span className={styles.eco}>{eco}</span>}
          {openingName}
        </p>
      )}
      {rows.length === 0 ? (
        <p className={styles.empty}>Starting position</p>
      ) : (
        <ol className={styles.moves} data-layout={layout} aria-label="Moves">
          {rows.map((row, index) => (
            <Fragment key={row.moveNumber}>
              <li className={styles.row}>
                <span className={styles.number}>{row.moveNumber}.</span>
                <span className={styles.cell}>{cell(row.white)}</span>
                {row.black && <span className={styles.cell}>{cell(row.black)}</span>}
              </li>
              {index === variationAt && line}
            </Fragment>
          ))}
        </ol>
      )}
    </div>
  );
}
