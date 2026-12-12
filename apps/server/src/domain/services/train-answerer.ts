import type { Epd } from '@chessbook/domain/chess/epd';
import { toEpd } from '@chessbook/domain/chess/position';
import type { TrainAnswer } from '@chessbook/domain/train/train-answer';
import type { TrainAnswerResult } from '@chessbook/domain/train/train-answer-result';
import { Result } from 'better-result';
import type { TrainAnswerLogRepository } from '../../infrastructure/repositories/sqlite-train-answer-log-repository';
import type { TrainCardRepository } from '../../infrastructure/repositories/sqlite-train-card-repository';
import type { Clock } from '../../infrastructure/shared/clock';
import { IllegalPosition } from '../explorer/errors';
import { trainStreak } from '../train/train-answer-log';
import { answerTrainCard, newTrainCard } from '../train/train-card';

export interface TrainAnswererDeps {
  readonly cards: TrainCardRepository;
  readonly logs: TrainAnswerLogRepository;
  readonly clock: Clock;
}

export interface TrainAnswerer {
  answer(answer: TrainAnswer): Promise<Result<TrainAnswerResult, IllegalPosition>>;
}

export function createTrainAnswerer({ cards, logs, clock }: TrainAnswererDeps): TrainAnswerer {
  return {
    answer: ({ puzzleId, grade }) =>
      Result.gen(async function* () {
        const epd = yield* normalise(puzzleId);
        const now = clock.now();
        const card = answerTrainCard((await cards.find(epd)) ?? newTrainCard(epd, now), grade, now);
        await cards.save(card);
        await logs.insert({ epd, grade, answeredAt: now.toISOString() });
        return Result.ok({ streak: trainStreak(await logs.list()), dueAt: card.dueAt });
      }),
  };
}

function normalise(epd: Epd): Result<Epd, IllegalPosition> {
  const position = toEpd(epd);
  return position ? Result.ok(position) : Result.err(new IllegalPosition({ epd, message: 'Illegal position' }));
}
