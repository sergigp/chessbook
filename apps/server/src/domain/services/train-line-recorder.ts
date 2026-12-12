import type { Epd } from '@chessbook/domain/chess/epd';
import { playLine, toEpd } from '@chessbook/domain/chess/position';
import type { TrainLine } from '@chessbook/domain/train/train-line';
import { Result } from 'better-result';
import type { TrainLineRepository } from '../../infrastructure/repositories/sqlite-train-line-repository';
import { IllegalMove, IllegalPosition } from '../explorer/errors';

export interface TrainLineRecorderDeps {
  readonly lines: TrainLineRepository;
}

export interface TrainLineRecorder {
  /** Stores the line for the normalised position, moves in standard UCI, replacing any earlier one. */
  record(line: TrainLine): Promise<Result<void, IllegalPosition | IllegalMove>>;
}

export function createTrainLineRecorder({ lines }: TrainLineRecorderDeps): TrainLineRecorder {
  return {
    record: (line) =>
      Result.gen(async function* () {
        const epd = yield* normalise(line.epd);
        const moves = yield* standardMoves(epd, line.moves);
        await lines.save({ ...line, epd, moves });
        return Result.ok(undefined);
      }),
  };
}

function normalise(epd: Epd): Result<Epd, IllegalPosition> {
  const position = toEpd(epd);
  return position ? Result.ok(position) : Result.err(new IllegalPosition({ epd, message: 'Illegal position' }));
}

function standardMoves(epd: Epd, moves: TrainLine['moves']): Result<TrainLine['moves'], IllegalMove> {
  const played = playLine(moves, epd);
  if (played) return Result.ok(played.map((move) => move.uci));
  return Result.err(new IllegalMove({ epd, uci: moves.join(' '), message: 'Illegal move' }));
}
