import type { Epd } from '@chessbook/domain/chess/epd';
import type { PlayedMove } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';
import type { RepertoireMove } from '@chessbook/domain/repertoire/repertoire-move';
import type { TrainLine } from '@chessbook/domain/train/train-line';
import type { TrainWork } from '@chessbook/domain/train/train-work';
import type { Game } from '../games/game';
import { pliesOf } from '../games/game-plies';
import { positionScores } from './position-scores';
import { engineCandidates, openingCandidate, type TrainCandidate } from './train-candidate';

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

export function buildTrainCatalog({ games, evaluations, lines }: TrainCatalogInput): TrainCatalog {
  const analysed = games.map((game) => analyseGame(game, evaluations, lines));
  return {
    totalGames: games.length,
    analysedGames: analysed.filter(({ done }) => done).length,
    work: [],
    positions: analysed.flatMap(({ positions }) => positions),
  };
}

interface GameAnalysis {
  /** every position scored and every engine candidate has a line */
  readonly done: boolean;
  readonly positions: readonly TrainPosition[];
}

function analyseGame(
  game: Game,
  evaluations: ReadonlyMap<Epd, Evaluation>,
  lines: ReadonlyMap<Epd, TrainLine>,
): GameAnalysis {
  const plies = pliesOf(game.pgn);
  const scores = positionScores(plies, new Map(), evaluations);
  const engine = engineCandidates(game, plies, scores);
  const done = scores.every((score) => score !== undefined) && engine.every(({ epd }) => lines.has(epd));
  const opening = openingCandidate(game, plies);
  const trainable = [...(done ? engine : []), ...(opening ? [opening] : [])];
  return {
    done,
    positions: trainable.map((candidate) => ({
      candidate,
      game,
      plies,
      line: lines.get(candidate.epd),
      repertoireUcis: [],
    })),
  };
}
