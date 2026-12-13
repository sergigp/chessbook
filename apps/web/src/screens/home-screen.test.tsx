import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeGameSource } from '@chessbook/server/testing/fake-game-source';
import { TEST_APP_NOW } from '@chessbook/server/testing/test-app';
import { paths, routes } from '../routes';
import { gameDay, playedGame } from '../test-support/factories';
import { useFakeTime } from '../test-support/fake-time';
import { inProcessApi } from '../test-support/in-process-api';
import { renderScreen } from '../test-support/render';
import { HomeScreen } from './home-screen';

const ENDPOINTS = [
  'GET /api/games',
  'GET /api/practice/overview',
  'GET /api/repertoires',
  'GET /api/settings',
  'GET /api/train/overview',
];

const PRACTICE = { dueCount: 0, practicedToday: 0, dailyGoal: 10, streak: 0 };

async function onboarded(options: Parameters<typeof inProcessApi>[0] = {}) {
  const api = await inProcessApi(options);
  await api.seed.settings({ onboarded: true });
  return api;
}

/** Serves the repertoire list with `patch` applied to the repertoire called `name`. */
function patchRepertoire(api: Awaited<ReturnType<typeof inProcessApi>>, name: string, patch: object) {
  api.overrideRoute('GET', '/api/repertoires', async (request) => {
    const list = (await (await api.forward(request)).json()) as { name: string }[];
    return Response.json(list.map((item) => (item.name === name ? { ...item, ...patch } : item)));
  });
}

const card = (name: string) => screen.findByRole('region', { name });

describe('HomeScreen', () => {
  it('should show the goal and streak of today', async () => {
    const api = await onboarded();
    api.overrideRoute('GET', '/api/practice/overview', () =>
      Response.json({ ...PRACTICE, practicedToday: 12, streak: 4 }),
    );

    renderScreen(<HomeScreen />);

    expect(await screen.findByText('Daily goal reached · 4-day streak')).toBeDefined();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Today');
  });

  it('should split the due moves between White and Black openings', async () => {
    const api = await onboarded();
    const white = await api.seed.repertoire('white', 'Italian');
    await api.seed.line(white.id, '1.e4 e5 2.Nf3 Nc6 3.Bc4');
    await api.seed.repertoire('black', 'Sicilian');
    patchRepertoire(api, 'Sicilian', { dueCount: 39, savedCount: 40 });
    api.overrideRoute('GET', '/api/practice/overview', () =>
      Response.json({ ...PRACTICE, dueCount: 42, practicedToday: 4 }),
    );
    const view = renderScreen(<HomeScreen />, { routes: { '/openings/practice': <p>Practice</p> } });

    const review = await card('Opening review');
    const link = await within(review).findByRole('link', { name: 'Review 42 moves' });
    await within(review).findByText('39');
    const text = review.textContent;
    await view.user.click(link);

    expect(text).toContain('42 moves due');
    expect(text).toContain('White openings3');
    expect(text).toContain('Black openings39');
    expect(text).toContain('Daily goal4 / 10');
    expect(view.location().pathname).toBe(routes.openingsPractice());
  });

  it('should say all caught up with the next review', async () => {
    useFakeTime();
    const api = await onboarded();
    const white = await api.seed.repertoire('white', 'Italian');
    await api.seed.line(white.id, '1.e4');
    const nextDueAt = new Date(Date.parse(TEST_APP_NOW) + 2 * 86_400_000).toISOString();
    api.overrideRoute('GET', '/api/practice/overview', () => Response.json({ ...PRACTICE, nextDueAt }));

    renderScreen(<HomeScreen />);

    const review = await card('Opening review');
    await within(review).findByText('All caught up');
    expect(within(review).getByText('Next review due in 2 days.')).toBeDefined();
    expect(within(review).getByRole('link', { name: 'Practice anyway' }).getAttribute('href')).toBe(
      routes.openingsPractice({ all: true }),
    );
  });

  it('should invite a user without moves to build their first lines', async () => {
    const api = await onboarded();
    await api.seed.repertoire('black', 'Sicilian');
    const white = await api.seed.repertoire('white', 'Italian');

    renderScreen(<HomeScreen />);

    const review = await card('Opening review');
    await within(review).findByText('Build your first lines');
    expect(within(review).getByRole('link', { name: 'Start building' }).getAttribute('href')).toBe(
      routes.build(white.id),
    );
  });

  it('should show the positions to train and the games that left the repertoire', async () => {
    const game = playedGame('chesscom', 'g1', ['e4', 'e5', 'Bc4'], { playedAt: gameDay(20) });
    const api = await onboarded({
      gameSources: [fakeGameSource('lichess'), fakeGameSource('chesscom', [game])],
    });
    await api.seed.settings({ chesscomUsername: 'me' });
    const white = await api.seed.repertoire('white');
    await api.seed.line(white.id, '1.e4 e5 2.Nf3');
    await api.seed.syncGames();
    api.overrideRoute('GET', '/api/train/overview', () =>
      Response.json({ totalGames: 100, analysedGames: 100, duePuzzles: 378, streak: 2, work: [] }),
    );

    renderScreen(<HomeScreen />);

    const train = await card('Train from my games');
    await within(train).findByText('1 game');
    await within(train).findByText('378');
    expect(train.textContent).toContain('Moments from your last 100 games where a better move existed.');
    expect(
      within(train)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['1 game', routes.games({ kind: 'mistake' })],
      ['0 gaps', routes.games({ kind: 'gap' })],
      ['Start training', paths.train],
    ]);
  });

  it('should invite to connect an account to train from games', async () => {
    await onboarded({ endpoints: ENDPOINTS });

    renderScreen(<HomeScreen />);

    const train = await card('Train from my games');
    await within(train).findByText('Connect a Chess.com or Lichess account to train from your games.');
    expect(within(train).getByRole('link').getAttribute('href')).toBe(paths.settings);
  });

  it('should list the repertoires with coverage, mastery and due moves', async () => {
    const api = await onboarded();
    await api.seed.repertoire('black', 'Sicilian');
    const white = await api.seed.repertoire('white', 'Italian');
    patchRepertoire(api, 'Italian', { savedCount: 72, dueCount: 54, coverage: 0.55, mastery: 0.36 });

    renderScreen(<HomeScreen />);

    const italian = await screen.findByRole('link', { name: /Italian/ });
    const rows = screen.getAllByRole('link', { name: /Italian|Sicilian/ });
    expect(rows[0]).toBe(italian);
    expect(italian.getAttribute('href')).toBe(routes.repertoire(white.id));
    for (const text of ['72 moves', 'Coverage 55%', 'Mastered 36%', '54 due']) {
      expect(italian.textContent).toContain(text);
    }
    expect(rows[1]?.textContent).toContain('Not started');
    expect(rows[1]?.textContent).toContain('Coverage 0%');
    expect(screen.getByRole('link', { name: 'All openings' }).getAttribute('href')).toBe(paths.openings);
  });

  it('should list the four most recent games', async () => {
    const games = [1, 2, 3, 4, 5].map((day) =>
      playedGame('chesscom', `g${day}`, ['e4', 'e5'], { playedAt: gameDay(day), black: `rival${day}` }),
    );
    const api = await onboarded({ gameSources: [fakeGameSource('lichess'), fakeGameSource('chesscom', games)] });
    await api.seed.settings({ chesscomUsername: 'me' });
    await api.seed.syncGames();

    renderScreen(<HomeScreen />);

    const recent = await card('Recent games');
    await within(recent).findByRole('link', { name: /rival5/ });
    const rows = within(recent).getAllByRole('link', { name: /rival/ });
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(
      [5, 4, 3, 2].map((day) => routes.game(`chesscom:g${day}`)),
    );
    expect(rows[0]?.textContent).toContain('Won');
  });

  it('should say if the recent games cannot be loaded', async () => {
    const api = await onboarded({ endpoints: ENDPOINTS });
    api.failRoute('GET', '/api/games', 500);

    renderScreen(<HomeScreen />);

    expect(await within(await card('Recent games')).findByText('Could not load your games.')).toBeDefined();
  });

  it('should say if the positions to train cannot be loaded', async () => {
    const api = await onboarded({ endpoints: ENDPOINTS });
    await api.seed.settings({ lichessUsername: 'me' });
    api.failRoute('GET', '/api/train/overview', 500);

    renderScreen(<HomeScreen />);

    expect(await within(await card('Train from my games')).findByText('Could not load the positions.')).toBeDefined();
  });

  it('should send first-time users to onboarding', async () => {
    await inProcessApi({ endpoints: ENDPOINTS });
    const view = renderScreen(<HomeScreen />, { routes: { '/onboarding': <p>Onboarding</p> } });

    await screen.findByText('Onboarding');
    expect(view.location().pathname).toBe(routes.onboarding());
  });
});
