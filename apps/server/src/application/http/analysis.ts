import { Hono } from 'hono';
import type { AnalysisStatusResponse } from '@chessbook/domain/games/analysis-status-response';
import type { AnalysisQueueStatus, GameAnalysisService } from '../../domain/services/game-analysis-service';

export function analysisRouter(deps: { readonly analysis: GameAnalysisService }) {
  return new Hono().get('/status', async (c) => c.json(toAnalysisStatusResponse(await deps.analysis.status()), 200));
}

function toAnalysisStatusResponse({ engine, queued, current, coach }: AnalysisQueueStatus): AnalysisStatusResponse {
  return { engine, queued, current, coach };
}
