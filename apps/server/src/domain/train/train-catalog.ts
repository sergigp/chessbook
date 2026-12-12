import type { Epd } from '@chessbook/domain/chess/epd';
import type { PlayedMove } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';
import type { RepertoireMove } from '@chessbook/domain/repertoire/repertoire-move';
import type { TrainLine } from '@chessbook/domain/train/train-line';
import type { TrainWork } from '@chessbook/domain/train/train-work';
import type { Game } from '../games/game';
import type { TrainCandidate } from './train-candidate';

export interface TrainPosition {
  readonly candidate: TrainCandidate;
  readonly game: Game;
  readonly plies: readonly PlayedMove[];
  readonly line?: TrainLine | undefined;
  readonly repertoireUcis: readonly Uci[];
}

export interface TrainCatalogInput {
  /** recent games of my usernames, newest first */
  readonly games: readonly Game[];
  readonly evaluations: ReadonlyMap<Epd, Evaluation>;
  readonly lines: ReadonlyMap<Epd, TrainLine>;
  /** enabled own moves of the repertoires of the games' opening reviews */
  readonly repertoireMoves: readonly RepertoireMove[];
}

export interface TrainCatalog {
  readonly totalGames: number;
  readonly analysedGames: number;
  readonly work: readonly TrainWork[];
  /** trainable positions, one per EPD */
  readonly positions: readonly TrainPosition[];
}

export function buildTrainCatalog(_input: TrainCatalogInput): TrainCatalog {
  return { totalGames: 0, analysedGames: 0, work: [], positions: [] };
}
