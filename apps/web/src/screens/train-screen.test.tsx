import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { fakeGameSource } from '@chessbook/server/testing/fake-game-source';
import { stockfishEngine } from '../adapters/stockfish-engine';
import { routes } from '../routes';
import { runFakeTime, useFakeTime } from '../test-support/fake-time';
import { FakeWorker } from '../test-support/fake-worker';
import { epdAfter, playedGame } from '../test-support/factories';
import { inProcessApi } from '../test-support/in-process-api';
import { renderScreen } from '../test-support/render';
import { TrainScreen } from './train-screen';

describe('TrainScreen', () => {
  it('should show the analysis progress and the positions ready', async () => {
    const api = await inProcessApi({
      gameSources: gamesOf(deviation('g1'), playedGame('lichess', 'g2', ['e4', 'c5'])),
    });
    await seedDeviation(api);
    renderScreen(<TrainScreen />, { route: routes.train() });

    const progress = await screen.findByText('Analysed 1/2 games');

    expect({
      progress: progress.textContent,
      ready: screen.getByText('1 position ready').textContent,
      streak: screen.getByText('Streak: 0').textContent,
      start: screen.getByRole('button', { name: 'Start training' }).hasAttribute('disabled'),
    }).toEqual({ progress: 'Analysed 1/2 games', ready: '1 position ready', streak: 'Streak: 0', start: false });
  });

  it('should show when every recent game is analysed', async () => {
    const api = await inProcessApi({ gameSources: gamesOf(deviation('g1')) });
    await seedDeviation(api);
    renderScreen(<TrainScreen />, { route: routes.train() });

    expect(await screen.findByText('All 1 recent games analysed')).toBeDefined();
  });

  it('should point to my games when there are no games to train on', async () => {
    await inProcessApi();
    const view = renderScreen(<TrainScreen />, { route: routes.train(), routes: { '/games': <p>Games</p> } });

    await screen.findByText('No games to train on yet');
    await view.user.click(screen.getByRole('link', { name: 'Go to My games' }));

    expect(view.location().pathname).toEqual(routes.games());
  });

  describe('background analysis', () => {
    beforeEach(() => vi.stubGlobal('Worker', class extends FakeWorker {}));
    afterEach(() => FakeWorker.instances.splice(0));

    it('should analyse the unscored positions and store their evaluations', async () => {
      const api = await oneGameApi();
      FakeWorker.answerSearches((epd) => answerWith(epd === START_EPD ? 'e2e4' : 'e7e5'));

      renderAnalysing();

      await screen.findByText('All 1 recent games analysed');
      expect({
        searches: sent().filter((command) => command.startsWith('go')),
        bodies: api.requestsTo('POST', '/api/positions/evaluation').map((request) => request.body),
      }).toEqual({
        searches: ['go depth 12', 'go depth 12'],
        bodies: [
          { epd: START_EPD, depth: 12, cp: 20, bestUci: 'e2e4' },
          { epd: epdAfter('1.e4'), depth: 12, cp: -20, bestUci: 'e7e5' },
        ],
      });
    });

    it('should compute and store a forcing line', async () => {
      const api = await oneGameApi();
      await api.seed.evaluation('', { cp: 300 });
      await api.seed.evaluation('1.e4', { cp: -300 });
      const searched: Record<string, readonly [string, string]> = {
        [START_EPD]: ['cp 300 pv d2d4 d7d5', 'cp 0 pv a2a3'],
        [epdAfter('1.d4 d5')]: ['cp 300 pv c2c4 e7e6', 'cp 0 pv a2a3'],
        [epdAfter('1.d4 d5 2.c4 e6')]: ['cp 300 pv b1c3 g8f6', 'cp 290 pv g1f3'],
      };
      FakeWorker.answerSearches((epd) => ({
        info: (searched[epd] ?? []).map((line, index) => `info depth 16 multipv ${index + 1} score ${line}`),
        bestMove: 'a2a3',
      }));

      renderAnalysing();

      await screen.findByText('All 1 recent games analysed');
      expect({
        options: sent().filter((command) => command.startsWith('setoption')),
        bodies: api.requestsTo('POST', '/api/train/lines').map((request) => request.body),
      }).toEqual({
        options: ['setoption name MultiPV value 2'],
        bodies: [{ epd: START_EPD, moves: ['d2d4', 'd7d5', 'c2c4'], scores: [{ cp: 300 }, { cp: 300 }] }],
      });
    });

    it('should search an interrupted position again', async () => {
      const api = await oneGameApi();
      await api.seed.evaluation('1.e4', { cp: 20 });
      renderAnalysing();
      const searches = () => sent().filter((command) => command.startsWith('go'));
      await waitFor(() => expect(searches()).toHaveLength(1));

      act(() => {
        stockfishEngine()?.analyse({ epd: epdAfter('1.d4'), depth: 18, onUpdate: () => undefined });
        emit('bestmove e2e4');
        emit('bestmove d7d5');
      });
      await waitFor(() => expect(searches()).toHaveLength(3));
      act(() => {
        emit('info depth 12 score cp 20 pv e2e4');
        emit('bestmove e2e4');
      });

      await screen.findByText('All 1 recent games analysed');
      expect(api.requestsTo('POST', '/api/positions/evaluation').map((request) => request.body)).toEqual([
        { epd: START_EPD, depth: 12, cp: 20, bestUci: 'e2e4' },
      ]);
    });

    it('should not analyse without the engine', async () => {
      vi.stubGlobal('Worker', undefined);
      const api = await oneGameApi();

      renderAnalysing();

      await screen.findByText('Analysed 0/1 games');
      expect({
        workers: FakeWorker.instances.length,
        evaluations: api.requestsTo('POST', '/api/positions/evaluation'),
      }).toEqual({ workers: 0, evaluations: [] });
    });

    it('should retry thirty seconds after a failed store', async () => {
      useFakeTime();
      const api = await oneGameApi();
      api.failRoute('POST', '/api/positions/evaluation', 500, undefined, { times: 1 });
      FakeWorker.answerSearches((epd) => answerWith(epd === START_EPD ? 'e2e4' : 'e7e5'));
      const searches = () => sent().filter((command) => command.startsWith('go')).length;

      renderAnalysing();
      await runFakeTime(1000);
      await runFakeTime(27_000);
      const before = searches();
      await runFakeTime(4000);

      expect({ before, after: searches() }).toEqual({ before: 1, after: 3 });
    });
  });
});

async function oneGameApi() {
  const api = await inProcessApi({ gameSources: gamesOf(playedGame('lichess', 'g1', ['e4'])) });
  await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
  await api.seed.syncGames();
  return api;
}

function renderAnalysing() {
  return renderScreen(<TrainScreen />, { route: routes.train(), shell: true });
}

function answerWith(move: string) {
  return { info: [`info depth 12 score cp 20 pv ${move}`], bestMove: move };
}

function sent(): readonly string[] {
  return FakeWorker.instances.flatMap((worker) => worker.sent);
}

function emit(line: string): void {
  FakeWorker.instances[0]?.emit(line);
}

/** 3.Bc4 where the repertoire plays 2.Nf3 */
function deviation(id: string) {
  return playedGame('lichess', id, ['e4', 'e5', 'Bc4']);
}

function gamesOf(...games: ReturnType<typeof playedGame>[]) {
  return [fakeGameSource('lichess', games), fakeGameSource('chesscom')];
}

/** Connects me, saves 1.e4 e5 2.Nf3, syncs and scores every position of the deviating game. */
async function seedDeviation(api: Awaited<ReturnType<typeof inProcessApi>>) {
  await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
  const white = await api.seed.repertoire('white');
  await api.seed.line(white.id, '1.e4 e5 2.Nf3');
  await api.seed.syncGames();
  for (const moves of ['', '1.e4', '1.e4 e5', '1.e4 e5 2.Bc4']) await api.seed.evaluation(moves, { cp: 20 });
}
