import type { Epd } from '@chessbook/domain/chess/epd';
import type { PlayedMove } from '@chessbook/domain/chess/position';
import type { Score } from '@chessbook/domain/chess/score';
import { FORCING_LINE_MAX_MOVES } from '@chessbook/domain/train/train-thresholds';
import type { Uci } from '@chessbook/domain/chess/uci';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';
import type { RepertoireMove } from '@chessbook/domain/repertoire/repertoire-move';
import type { TrainPuzzleKind } from '@chessbook/domain/train/train-puzzle-kind';
import type { TrainLine } from '@chessbook/domain/train/train-line';
import type { TrainWork } from '@chessbook/domain/train/train-work';
import type { Game } from '../games/game';
import { pliesOf } from '../games/game-plies';
import { pgnEvals } from '../pgn/pgn-evals';
import { positionScores, positionsOf } from './position-scores';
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

interface GameAnalysis {
  /** every position scored and every engine candidate has a line */
  readonly done: boolean;
  /** what the browser still has to compute: unscored positions first, then missing lines */
  readonly work: readonly TrainWork[];
  readonly positions: readonly TrainPosition[];
}

const KIND_PRIORITY: readonly TrainPuzzleKind[] = ['opening', 'missed-chance', 'blunder', 'ordinary'];

export function buildTrainCatalog({ games, evaluations, lines, repertoireMoves }: TrainCatalogInput): TrainCatalog {
  const analysed = games.map((game) => analyseGame(game, evaluations, lines, repertoireMoves));
  return {
    totalGames: games.length,
    analysedGames: analysed.filter(({ done }) => done).length,
    work: analysed.find(({ done }) => !done)?.work ?? [],
    positions: onePerPosition(analysed.flatMap(({ positions }) => positions)),
  };
}

function analyseGame(
  game: Game,
  evaluations: ReadonlyMap<Epd, Evaluation>,
  lines: ReadonlyMap<Epd, TrainLine>,
  repertoireMoves: readonly RepertoireMove[],
): GameAnalysis {
  const plies = pliesOf(game.pgn);
  const scores = positionScores(plies, pgnEvals(game.pgn), evaluations);
  const engine = engineCandidates(game, plies, scores);
  const done = scores.every((score) => score !== undefined) && engine.every(({ epd }) => lines.has(epd));
  const opening = openingCandidate(game, plies);
  const position = (candidate: TrainCandidate): TrainPosition => ({
    candidate,
    game,
    plies,
    line: lines.get(candidate.epd),
    repertoireUcis: candidate.kind === 'opening' ? savedMoves(game, candidate.epd, repertoireMoves) : [],
  });
  const openings = opening ? [position(opening)].filter(({ repertoireUcis }) => repertoireUcis.length > 0) : [];
  return {
    done,
    work: workOf(plies, scores, engine, lines),
    positions: [...(done ? engine.map(position) : []), ...openings],
  };
}

/** My saved moves at the deviation in the review's repertoire, the expected one first. */
function savedMoves(game: Game, epd: Epd, moves: readonly RepertoireMove[]): Uci[] {
  return moves
    .filter((move) => move.repertoireId === game.review?.repertoireId && move.epd === epd)
    .map((move) => move.uci)
    .toSorted((a, b) => Number(b === game.review?.expectedUci) - Number(a === game.review?.expectedUci));
}

/** Keeps one position per EPD: by kind, then the most recent game (positions come newest game first). */
function onePerPosition(positions: readonly TrainPosition[]): TrainPosition[] {
  const preferred = positions.toSorted(
    (a, b) => KIND_PRIORITY.indexOf(a.candidate.kind) - KIND_PRIORITY.indexOf(b.candidate.kind),
  );
  const byEpd = new Map(preferred.toReversed().map((position) => [position.candidate.epd, position]));
  return [...byEpd.values()];
}

function workOf(
  plies: readonly PlayedMove[],
  scores: readonly (Score | undefined)[],
  engine: readonly TrainCandidate[],
  lines: ReadonlyMap<Epd, TrainLine>,
): TrainWork[] {
  const unscored = positionsOf(plies).filter((_, index) => scores[index] === undefined);
  if (unscored.length > 0) return [...new Set(unscored)].map((epd) => ({ kind: 'position', epd }));
  return engine
    .filter(({ epd }) => !lines.has(epd))
    .map(({ epd, kind }) => ({ kind: 'line', epd, maxMoves: kind === 'ordinary' ? 1 : FORCING_LINE_MAX_MOVES }));
}
