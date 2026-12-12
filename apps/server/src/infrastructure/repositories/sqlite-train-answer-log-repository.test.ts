import { describe, expect, it } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { TrainAnswerLog } from '../../domain/train/train-answer-log';
import { testDatabase } from '../shared/test-database';
import { createSqliteTrainAnswerLogRepository } from './sqlite-train-answer-log-repository';

describe('sqlite train answer log repository', () => {
  it('should list the answers newest first', async () => {
    const logs = createSqliteTrainAnswerLogRepository(await testDatabase());
    const answers = [
      anAnswerLog({ grade: 'good', answeredAt: '2026-12-01T12:00:00.000Z' }),
      anAnswerLog({ grade: 'mistake', answeredAt: '2026-12-01T12:05:00.000Z' }),
      anAnswerLog({ grade: 'best', answeredAt: '2026-12-01T12:10:00.000Z' }),
    ];

    for (const answer of answers) await logs.insert(answer);

    expect(await logs.list()).toEqual(answers.toReversed());
  });
});

function anAnswerLog(overrides: Partial<TrainAnswerLog>): TrainAnswerLog {
  return TrainAnswerLog.parse({ epd: START_EPD, grade: 'good', answeredAt: '2026-12-01T12:00:00.000Z', ...overrides });
}
