import { TrainAnswer } from '@chessbook/domain/train/train-answer';
import { TrainLine } from '@chessbook/domain/train/train-line';
import { matchError } from 'better-result';
import { Hono, type Context } from 'hono';
import type { IllegalMove, IllegalPosition } from '../../domain/explorer/errors';
import type { TrainAnswerer } from '../../domain/services/train-answerer';
import type { TrainLineRecorder } from '../../domain/services/train-line-recorder';
import type { TrainOverviewReader } from '../../domain/services/train-overview-reader';
import type { TrainSessionStarter } from '../../domain/services/train-session-starter';
import { validator } from './validator';

export interface TrainRouterDeps {
  readonly overview: TrainOverviewReader;
  readonly starter: TrainSessionStarter;
  readonly lines: TrainLineRecorder;
  readonly answerer: TrainAnswerer;
}

export function trainRouter(deps: TrainRouterDeps) {
  return new Hono()
    .get('/overview', async (c) => c.json(await deps.overview.read(), 200))
    .post('/sessions', async (c) => c.json(await deps.starter.start(), 200))
    .post('/answers', validator('json', TrainAnswer), async (c) => {
      const result = await deps.answerer.answer(c.req.valid('json'));
      if (result.isErr()) return answerFailure(c, result.error);
      return c.json(result.value, 200);
    })
    .post('/lines', validator('json', TrainLine), async (c) => {
      const result = await deps.lines.record(c.req.valid('json'));
      if (result.isErr()) return lineFailure(c, result.error);
      return c.body(null, 204);
    });
}

function answerFailure(c: Context, error: IllegalPosition) {
  return matchError(error, { IllegalPosition: ({ message }) => c.json({ error: message }, 400) });
}

function lineFailure(c: Context, error: IllegalPosition | IllegalMove) {
  return matchError(error, {
    IllegalPosition: ({ message }) => c.json({ error: message }, 400),
    IllegalMove: ({ message }) => c.json({ error: message }, 400),
  });
}
