import type { ReactNode } from 'react';
import { ENGINE_NAME } from '../../adapters/stockfish-engine';
import type { StockfishState } from '../../hooks/use-stockfish';
import { Button } from '../ui/button';
import { Toggle } from '../ui/toggle';
import { EngineLines, type EngineLinesProps } from './engine-lines';
import styles from './games.module.css';

export interface MovesTabProps extends Omit<EngineLinesProps, 'lines'> {
  /** `Accuracy …`, once analysed */
  readonly accuracy: string | undefined;
  readonly engineEnabled: boolean;
  readonly onToggleEngine: (enabled: boolean) => void;
  readonly engine: StockfishState;
  /** shown while a variation position is on the board */
  readonly onBackToGame?: (() => void) | undefined;
  readonly moveList: ReactNode;
}

/** Accuracy, the engine and the moves of the game. */
export function MovesTab({
  accuracy,
  engineEnabled,
  onToggleEngine,
  engine,
  onBackToGame,
  moveList,
  ...lines
}: MovesTabProps) {
  return (
    <div className={styles.details}>
      {accuracy && <p className={styles.hint}>{accuracy}</p>}
      <div className={styles.engine}>
        <Toggle checked={engineEnabled} onChange={onToggleEngine} label="Engine" />
        {engineEnabled && !engine.available && <p className={styles.hint}>The engine can't run in this browser</p>}
        {engineEnabled && engine.available && (
          <>
            <p className={styles.hint}>
              {ENGINE_NAME} · depth {engine.depth}
            </p>
            <EngineLines lines={engine.lines} {...lines} />
          </>
        )}
      </div>
      {onBackToGame && (
        <Button size="sm" onClick={onBackToGame}>
          Back to game
        </Button>
      )}
      {moveList}
    </div>
  );
}
