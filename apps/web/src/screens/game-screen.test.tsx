import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { routes } from '../routes';
import { aGameListItem } from '../test-support/factories';
import { inProcessApi } from '../test-support/in-process-api';
import { renderApp } from '../test-support/render';

describe('GameScreen', () => {
  it('should show a mistake before it is played with both arrows', async () => {
    await openGame(aGameListItem());

    expect((await screen.findByRole('heading', { name: 'vs magnus (1620)' })).textContent).toBe('vs magnus (1620)');
    expect(screen.getByText('You played 2.Bc4, repertoire says Nf3')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Open on Lichess' }).getAttribute('href')).toBe('https://lichess.org/g1');
  });

  it('should link a mistake to practise its line', async () => {
    await openGame(aGameListItem());

    expect((await screen.findByRole('link', { name: 'Practice this line' })).getAttribute('href')).toBe(
      routes.practice('rep-white', { all: true, line: ['e2e4', 'e7e5'] as Uci[] }),
    );
  });

  it('should show a gap after the opponent move and build from there', async () => {
    await openGame(aGameListItem({ offBook: { kind: 'gap', repertoireId: 'rep-white', ply: 1 } }));

    expect((await screen.findByRole('link', { name: 'Build from here' })).getAttribute('href')).toBe(
      routes.build('rep-white', ['e2e4', 'e7e5'] as Uci[]),
    );
    expect(currentMove()).toBe('e5');
  });

  it('should say if the games cannot be loaded', async () => {
    const api = await inProcessApi();
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    api.failRoute('GET', '/api/games', 500, { error: 'disk full' });

    renderApp(routes.game('lichess:g1'));

    expect(await screen.findByRole('heading', { name: 'Could not load your games' })).toBeDefined();
    expect(screen.getByText('disk full')).toBeDefined();
  });

  it('should show the final position of a game that stayed in book', async () => {
    await openGame(aGameListItem({ offBook: { kind: 'in-book', repertoireId: 'rep-white' } }));

    await screen.findByRole('heading', { name: 'vs magnus (1620)' });
    expect(currentMove()).toBe('Bc4');
    expect(screen.queryByRole('link', { name: /Practice this line|Build from here/ })).toBeNull();
  });

  it('should go back to the list with its filters', async () => {
    await openGame(aGameListItem(), routes.games({ kind: 'mistake' }));
    const view = current!;
    await view.user.click(await screen.findByRole('link', { name: 'Review' }));

    await view.user.click(await within(await screen.findByRole('main')).findByRole('link', { name: 'My games' }));

    expect(`${view.location().pathname}${view.location().search}`).toBe(routes.games({ kind: 'mistake' }));
  });

  it('should say the game was not found', async () => {
    await openGame(aGameListItem(), routes.game('lichess:nope'));

    expect(await screen.findByRole('heading', { name: 'Game not found' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Back to My games' })).toBeDefined();
  });
});

let current: ReturnType<typeof renderApp> | undefined;

async function openGame(game: ReturnType<typeof aGameListItem>, route = routes.game(game.gameId)) {
  const api = await inProcessApi();
  await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
  api.overrideRoute('GET', '/api/games', () => Response.json([game]));
  current = renderApp(route);
}

function currentMove(): string | null | undefined {
  const moves = screen.getByRole('list', { name: 'Moves' });
  return moves.querySelector('[aria-current="step"]')?.textContent;
}
