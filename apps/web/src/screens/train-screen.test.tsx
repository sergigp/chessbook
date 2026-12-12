import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeGameSource } from '@chessbook/server/testing/fake-game-source';
import { routes } from '../routes';
import { playedGame } from '../test-support/factories';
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
});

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
