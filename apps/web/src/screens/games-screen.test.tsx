import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { failingGameSource, fakeGameSource } from '@chessbook/server/testing/fake-game-source';
import { routes } from '../routes';
import { aGameListItem, gameDay, playedGame, trainOverview } from '../test-support/factories';
import { FakeWorker } from '../test-support/fake-worker';
import { inProcessApi } from '../test-support/in-process-api';
import { renderApp } from '../test-support/render';

const ENDPOINTS = [
  'GET /api/analysis/status',
  'GET /api/games',
  'GET /api/practice/overview',
  'GET /api/repertoires',
  'GET /api/settings',
  'GET /api/train/overview',
  'POST /api/games/sync',
];

describe('GamesScreen', () => {
  afterEach(() => FakeWorker.reset());

  it('should list every game with both players, result, accuracy, opening and date', async () => {
    await withGames([
      aGameListItem({ myRating: 1500 }),
      aGameListItem({ gameId: 'g2', opponent: 'bob', result: 'win', myRating: 1500, offBook: undefined }),
    ]);

    renderApp(routes.games());

    expect((await rows()).map((row) => row.textContent)).toEqual([
      "me 1500magnus 1620LostKing's Pawn GameNov 28Review",
      "me 1500bob 1620WonKing's Pawn GameNov 28Review",
    ]);
    expect(columns()).toEqual(['White', 'Black', 'Result', 'Accuracy', 'Opening', 'Date', 'Actions']);
  });

  it('should name me with my username on the game’s site', async () => {
    const api = await withGames([
      aGameListItem({ source: 'chesscom', mySide: 'black', myRating: 1480, opponent: 'bob', opponentRating: 1510 }),
    ]);
    await api.seed.settings({ chesscomUsername: 'herocc' });

    renderApp(routes.games());

    await waitFor(async () => expect(await players()).toEqual(['bob 1510', 'herocc 1480']));
  });

  it('should name me You without a username for the game’s site', async () => {
    await withGames([aGameListItem({ source: 'chesscom', myRating: 1480 })]);

    renderApp(routes.games());

    expect(await players()).toEqual(['You 1480', 'magnus 1620']);
  });

  it('should filter games by kind and side from the URL', async () => {
    await withGames(mixed());

    renderApp(routes.games({ kind: 'gap', side: 'black' }));

    expect((await rows()).map((row) => within(row).getByText(/^gapper|^magnus/).textContent)).toEqual(['gapper']);
    expect(pressed()).toEqual(['Hit a gap 1', 'Black']);
  });

  it('should change the filters with the chips and keep them in the URL', async () => {
    await withGames(mixed());
    const view = renderApp(routes.games());
    await rows();

    await view.user.click(screen.getByRole('button', { name: 'Left repertoire 1' }));
    await view.user.click(screen.getByRole('button', { name: 'White' }));
    const filtered = view.location().search;
    await view.user.click(screen.getByRole('button', { name: 'White' }));
    await view.user.click(screen.getByRole('button', { name: 'All 2' }));

    expect([filtered, view.location().search]).toEqual(['?filter=mistake&side=white', '']);
  });

  it('should say no game matches the filters', async () => {
    await withGames(mixed());

    renderApp(routes.games({ kind: 'gap', side: 'white' }));

    expect(await screen.findByText('No games match these filters.')).toBeDefined();
  });

  it('should show twenty games then more', async () => {
    await withGames(Array.from({ length: 42 }, (_, index) => aGameListItem({ gameId: `g${index}` })));
    const view = renderApp(routes.games());

    const first = (await rows()).length;
    const counted = screen.getByText(/^Showing/).textContent;
    await view.user.click(screen.getByRole('button', { name: 'Show more' }));

    expect([first, counted, (await rows()).length]).toEqual([20, 'Showing 20 of 42', 40]);
  });

  it('should link to review the fixes', async () => {
    await withGames(mixed());

    renderApp(routes.games());

    expect((await screen.findByRole('link', { name: 'Review the 1 fix' })).getAttribute('href')).toBe(
      routes.openingsPractice({ all: true }),
    );
  });

  it('should open a game page from its row', async () => {
    await withGames([aGameListItem()]);
    const view = renderApp(routes.games());

    await view.user.click(await screen.findByRole('link', { name: 'Review' }));

    expect(view.location().pathname).toBe(routes.game('lichess:g1'));
  });

  it('should open a game page by clicking anywhere on its row', async () => {
    await withGames([
      aGameListItem({ offBook: { kind: 'gap', repertoireId: 'rep-white', ply: 1 } }),
      aGameListItem({ gameId: 'lichess:g2', opponent: 'bob', offBook: undefined }),
    ]);
    const view = renderApp(routes.games({ kind: 'gap' }));
    const [row] = await rows();

    await view.user.click(within(row!).getByText('magnus'));

    expect(view.location().pathname).toBe(routes.game('lichess:g1'));
  });

  it('should say if the games cannot be loaded', async () => {
    const api = await withGames([]);
    api.failRoute('GET', '/api/games', 500, { error: 'disk full' });

    renderApp(routes.games());

    expect(await screen.findByRole('heading', { name: 'Could not load your games' })).toBeDefined();
    expect(screen.getByText('disk full')).toBeDefined();
  });

  it('should show my accounts, the game count and the positions ready to train in the header', async () => {
    const api = await withGames([aGameListItem(), aGameListItem({ gameId: 'g2' })]);
    await api.seed.settings({ chesscomUsername: 'mine' });
    api.overrideRoute('GET', '/api/train/overview', () => Response.json(trainOverview({ duePuzzles: 3 })));

    renderApp(routes.games());

    await waitFor(() =>
      expect(header()).toEqual({ hint: 'me on Lichess, mine on Chess.com · 2 games', sync: true, train: 'Train3' }),
    );
  });

  it('should say no account is connected and show no train count without positions ready', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });

    renderApp(routes.games());

    await screen.findByText('Connect your accounts');

    await waitFor(() =>
      expect(header()).toEqual({ hint: 'No accounts connected · 0 games', sync: false, train: 'Train' }),
    );
  });

  it('should invite to connect accounts', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    const view = renderApp(routes.games());

    await screen.findByText('Connect your accounts');
    const syncButton = screen.queryByRole('button', { name: 'Sync now' });
    await view.user.click(screen.getByRole('link', { name: 'Open settings' }));

    expect({ syncButton, location: view.location().pathname }).toEqual({
      syncButton: null,
      location: routes.settings(),
    });
  });

  it('should sync games and show the new ones', async () => {
    const game = playedGame('chesscom', 'g1', ['e4', 'e5'], { black: 'rival' });
    const api = await inProcessApi({ gameSources: [fakeGameSource('lichess'), fakeGameSource('chesscom', [game])] });
    await api.seed.settings({ onboarded: true, chesscomUsername: 'me' });
    const view = renderApp(routes.games());
    await screen.findByText('No games synced yet');

    await view.user.click(await headerSyncButton());

    expect((await rows())[0]?.textContent).toContain('rival');
    expect(toastText()).toBe('1 new game: 0 mistakes, 0 gaps');
  });

  it('should analyse the synced games for training', async () => {
    vi.stubGlobal('Worker', class extends FakeWorker {});
    const api = await inProcessApi({
      gameSources: [fakeGameSource('lichess', [playedGame('lichess', 'g1', ['e4'])]), fakeGameSource('chesscom')],
    });
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    const view = renderApp(routes.games());

    await screen.findByText('No games synced yet');
    await view.user.click(await headerSyncButton());

    await waitFor(() =>
      expect(FakeWorker.instances.flatMap((worker) => worker.sent).filter((line) => line.startsWith('go'))).toEqual([
        'go depth 12',
      ]),
    );
  });

  it('should report the sources that failed during a sync', async () => {
    const api = await inProcessApi({
      endpoints: ENDPOINTS,
      gameSources: [failingGameSource('lichess'), fakeGameSource('chesscom')],
    });
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    const view = renderApp(routes.games());

    await view.user.click(await headerSyncButton());

    await waitFor(() => expect(toastText()).toBe('No new games. lichess: lichess unavailable'));
  });

  it('should show the error if the sync fails', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    api.failRoute('POST', '/api/games/sync', 500, { error: 'database is locked' });
    const view = renderApp(routes.games());

    await view.user.click(await headerSyncButton());

    await waitFor(() => expect(toastText()).toBe('database is locked'));
  });

  it('should offer to open settings when the server has no username to sync', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    api.failRoute('POST', '/api/games/sync', 422, { error: 'Configure a Lichess or Chess.com username first' });
    const view = renderApp(routes.games());

    await view.user.click(await headerSyncButton());
    await screen.findByText('Add a Lichess or Chess.com username to sync your games.');
    await view.user.click(screen.getByRole('button', { name: 'Open settings' }));

    expect(view.location().pathname).toBe(routes.settings());
  });

  it('should show my accuracy and a dot counting blunders and mistakes', async () => {
    await withGames([
      aGameListItem({
        analysis: { status: 'done', accuracy: 91, opponentAccuracy: 80, blunders: 1, mistakes: 2, inaccuracies: 4 },
      }),
      aGameListItem({
        gameId: 'g2',
        analysis: { status: 'done', accuracy: 97.5, opponentAccuracy: 80, blunders: 0, mistakes: 1, inaccuracies: 0 },
      }),
      aGameListItem({
        gameId: 'g3',
        analysis: { status: 'done', accuracy: 100, blunders: 0, mistakes: 0, inaccuracies: 2 },
      }),
    ]);

    renderApp(routes.games());

    expect(
      (await rows()).map((row) => {
        const dot = within(row).queryByTitle(/blunders and mistakes$/);
        return [within(row).getByText(/%$/).textContent, dot?.textContent, dot?.dataset.tone];
      }),
    ).toEqual([
      ['91%3', '3', 'blunder'],
      ['97.5%1', '1', 'mistake'],
      ['100%', undefined, undefined],
    ]);
  });

  it('should say a game is being analysed until it is done', async () => {
    const api = await inProcessApi({
      gameSources: [fakeGameSource('lichess', [playedGame('lichess', 'g1', ['e4', 'e5'], { playedAt: gameDay(28) })])],
    });
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    await api.seed.syncGames();
    const view = renderApp(routes.games());

    const before = within((await rows())[0]!).getByText('Analysing…').textContent;
    await api.server.worker.runUntilIdle();
    await view.queryClient.invalidateQueries();
    const [row] = await rows();

    expect([
      before,
      (await within(row!).findByText('100%')).textContent,
      within(row!).queryByText('Analysing…'),
    ]).toEqual(['Analysing…', '100%', null]);
  });
});

async function withGames(games: ReturnType<typeof aGameListItem>[]) {
  const api = await inProcessApi();
  await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
  api.overrideRoute('GET', '/api/games', () => Response.json(games));
  return api;
}

function mixed() {
  return [
    aGameListItem(),
    aGameListItem({
      gameId: 'g2',
      opponent: 'gapper',
      mySide: 'black',
      offBook: { kind: 'gap', repertoireId: 'r', ply: 1 },
    }),
  ];
}

/** the body rows of the games table */
async function rows(): Promise<HTMLElement[]> {
  const table = await screen.findByRole('table');
  return within(table).getAllByRole('row').slice(1);
}

function columns(): (string | null)[] {
  return screen.getAllByRole('columnheader').map((header) => header.getAttribute('aria-label') ?? header.textContent);
}

/** The White and Black cells of the first row. */
async function players(): Promise<(string | undefined)[]> {
  const [row] = await rows();
  return within(row!)
    .getAllByRole('cell')
    .slice(0, 2)
    .map((cell) => cell.textContent);
}

function pressed(): (string | null)[] {
  return screen.getAllByRole('button', { pressed: true }).map((button) => button.textContent);
}

async function headerSyncButton(): Promise<HTMLElement> {
  return (await screen.findAllByRole('button', { name: 'Sync now' }))[0]!;
}

/** The My games header: its accounts line, whether it offers a sync, the Train tab. */
function header() {
  const tabs = screen.getByRole('navigation', { name: 'My games sections' });
  return {
    hint: screen.queryByText(/ · \d+ games?$/)?.textContent,
    sync: screen.queryAllByRole('button', { name: 'Sync now' }).length > 0,
    train: within(tabs).getByRole('link', { name: /^Train/ }).textContent,
  };
}

/** the text of the toasts shown */
function toastText(): string | null {
  return screen.getByRole('status').textContent;
}
