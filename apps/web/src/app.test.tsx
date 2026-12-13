import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { inProcessApi } from './test-support/in-process-api';
import { renderApp } from './test-support/render';
import { routes } from './routes';

describe('App', () => {
  it('should send a first-time user from home to onboarding', async () => {
    await inProcessApi();

    const view = renderApp(routes.home());

    await screen.findByRole('heading', { name: 'What’s your rating?' });
    expect(view.location().pathname).toBe(routes.onboarding());
  });

  it('should mark the current section in the sidebar', async () => {
    const { white } = await seededApp();

    renderApp(routes.tree(white));

    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(currentLinks(nav)).toEqual(['Openings']);
  });

  it('should open each section from the sidebar', async () => {
    await seededApp();
    const view = renderApp(routes.settings());
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const visited: [string, string[]][] = [];

    for (const name of [/^Home/, /^Openings/, /^My games/, /^Settings/]) {
      await view.user.click(within(nav).getByRole('link', { name }));
      await waitFor(() => expect(currentLinks(nav)).toHaveLength(1));
      visited.push([view.location().pathname.split('/')[1] ?? '', currentLinks(nav)]);
    }

    expect(visited).toEqual([
      ['', ['Home']],
      ['openings', ['Openings']],
      ['games', ['My games']],
      ['settings', ['Settings']],
    ]);
  });

  it('should show the number of due moves next to Openings', async () => {
    const api = await inProcessApi();
    await api.seed.settings({ onboarded: true });
    const white = await api.seed.repertoire('white');
    await api.seed.line(white.id, '1.e4 e5 2.Nf3 Nc6 3.Bc4');

    renderApp(routes.settings());

    const openings = within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: /^Openings/ });
    expect((await within(openings).findByLabelText('3 due')).textContent).toBe('3');
  });

  it('should cap the due count shown next to Openings', async () => {
    const api = await inProcessApi();
    api.overrideRoute('GET', '/api/practice/overview', () =>
      Response.json({ dueCount: 120, practicedToday: 0, dailyGoal: 10, streak: 0 }),
    );

    renderApp(routes.settings());

    expect((await screen.findByLabelText('120 due')).textContent).toBe('99+');
  });

  it('should name the app chessbook', async () => {
    await seededApp();

    renderApp(routes.settings());

    const logo = screen.getByRole('link', { name: 'Chessbook home' });
    const html = readFileSync(join(import.meta.dirname, '../index.html'), 'utf8');
    expect({
      wordmark: logo.textContent,
      home: logo.getAttribute('href'),
      title: /<title>(.*)<\/title>/.exec(html)?.[1],
    }).toEqual({ wordmark: '♞chessbook', home: routes.home(), title: 'Chessbook' });
  });

  it('should show the dark theme while settings load', async () => {
    const api = await inProcessApi();
    const release = api.delayRoute('GET', '/api/settings');

    renderApp(routes.settings());

    await screen.findByRole('navigation', { name: 'Main' });
    expect(document.documentElement.dataset.theme).toBe('dark');
    release();
  });

  it('should show the saved light theme', async () => {
    const api = await inProcessApi();
    await api.seed.settings({ onboarded: true, theme: 'light' });

    renderApp(routes.settings());

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));
    expect(screen.queryByRole('button', { name: /Switch to .* theme/ })).toBeNull();
  });

  it('should redirect an old builder URL keeping its line', async () => {
    const { white } = await seededApp();

    const view = renderApp(`/repertoires/${white}/build?line=e2e4`);

    await waitFor(() => expect(pathOf(view)).toBe(`/openings/${white}/build?line=e2e4`));
  });

  it('should redirect an old tree URL to the repertoire tree', async () => {
    const { white } = await seededApp();

    const view = renderApp(`/tree?repertoire=${white}&line=e2e4`);

    await screen.findByRole('tree', { name: 'Repertoire tree' });
    expect(pathOf(view)).toBe(`/openings/${white}/tree?line=e2e4`);
  });

  it('should redirect an old practice URL to the repertoire practice', async () => {
    const { white } = await seededApp();

    const view = renderApp(`/practice?repertoireId=${white}&mode=individual`);

    await waitFor(() => expect(view.location().pathname).toBe(`/openings/${white}/practice`));
    expect(view.location().search).toContain('mode=individual');
  });

  it('should redirect an old practice URL without repertoire to the review of every repertoire', async () => {
    await seededApp();

    const view = renderApp('/practice?all=true');

    await waitFor(() => expect(view.location().pathname).toBe('/openings/practice'));
    expect(view.location().search).toContain('all=true');
  });

  it('should redirect the old train URL to the Train tab', async () => {
    await seededApp();

    const view = renderApp('/train');

    await waitFor(() => expect(view.location().pathname).toBe('/games/train'));
  });

  it('should show a not found page inside the shell', async () => {
    await inProcessApi();

    renderApp('/repertoires/id-1/nope');

    await screen.findByRole('heading', { name: 'Page not found' });
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeDefined();
  });
});

async function seededApp() {
  const api = await inProcessApi();
  await api.seed.settings({ onboarded: true });
  const white = await api.seed.repertoire('white');
  await api.seed.line(white.id, '1.e4');
  return { white: white.id };
}

function pathOf(view: ReturnType<typeof renderApp>): string {
  return `${view.location().pathname}${view.location().search}`;
}

function currentLinks(nav: HTMLElement): string[] {
  return within(nav)
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent?.replace(/\d+|\+/g, '') ?? '');
}
