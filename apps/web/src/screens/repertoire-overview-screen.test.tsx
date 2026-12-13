import { render as renderPolling, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ToastProvider } from '../components/ui/toast';
import { describe, expect, it } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { fakeExplorerClient } from '@chessbook/server/testing/fake-explorer-client';
import { paths, routes } from '../routes';
import { epdAfter, explorerPosition } from '../test-support/factories';
import { inProcessApi, parseMoves, type InProcessApi } from '../test-support/in-process-api';
import { renderScreen } from '../test-support/render';
import { RepertoireOverviewScreen } from './repertoire-overview-screen';

const ENDPOINTS = [
  'GET /api/practice/overview',
  'GET /api/repertoires/:id/gaps',
  'GET /api/repertoires/:id/overview',
  'GET /api/settings',
];

describe('RepertoireOverviewScreen', () => {
  it('should show coverage, mastery and saved moves', async () => {
    const { white } = await italian();

    render(white);

    await screen.findByRole('link', { name: 'Continue building' });
    expect({
      coverage: screen.getByRole('progressbar', { name: 'Coverage' }).getAttribute('aria-valuenow'),
      mastery: screen.getByRole('progressbar', { name: 'Mastery' }).getAttribute('aria-valuenow'),
      note: screen.getByText(/^Positions you reach/).textContent,
      saved: within(screen.getByRole('region', { name: 'Saved moves' })).getByText('2').textContent,
      tree: screen.getByRole('link', { name: 'Open the tree' }).getAttribute('href'),
    }).toEqual({
      coverage: '60',
      mastery: '0',
      note: 'Positions you reach in at least 1 in 150 games, to move 10.',
      saved: '2',
      tree: routes.tree(white),
    });
  });

  it('should open the builder at the biggest gap', async () => {
    const { white } = await italian();

    render(white);

    expect((await screen.findByRole('link', { name: 'Continue building' })).getAttribute('href')).toBe(
      routes.build(white, parseMoves('1.e4 c5')),
    );
  });

  it('should practise the due moves or all of them if none is due', async () => {
    const { api, white } = await italian();
    const view = render(white);
    const due = (await screen.findByRole('link', { name: 'Practice 2 due' })).getAttribute('href');
    view.unmount();
    api.overrideRoute('GET', '/api/repertoires/:id/overview', async (request) => {
      const response = await api.forward(request);
      return Response.json({ ...((await response.json()) as object), dueCount: 0 });
    });

    render(white);

    const all = (await screen.findByRole('link', { name: 'Practice all' })).getAttribute('href');
    expect([due, all]).toEqual([routes.practice(white), routes.practice(white, { all: true })]);
  });

  it('should list the biggest gaps with a link to fill each', async () => {
    const { white } = await italian();

    render(white);

    const gaps = await screen.findByRole('list', { name: 'Biggest gaps' });
    expect({
      row: within(gaps).getByRole('listitem').textContent,
      fill: within(gaps).getByRole('link', { name: 'Fill' }).getAttribute('href'),
    }).toEqual({
      row: expect.stringMatching(/1\.e4 c5.*40%/) as string,
      fill: routes.build(white, parseMoves('1.e4 c5')),
    });
  });

  it('should open autofill for all gaps', async () => {
    const { white } = await italian();
    const view = render(white);

    await view.user.click(await screen.findByRole('button', { name: 'Autofill all gaps' }));

    expect(within(await screen.findByRole('dialog')).getByRole('heading').textContent).toBe('Autofill remaining gaps');
  });

  it('should show the repertoire quality', async () => {
    const { api, white } = await italian();
    api.overrideRoute('GET', '/api/repertoires/:id/overview', async (request) => {
      const response = await api.forward(request);
      const stats = { effectiveness: 54.2, soundness: 96, learnability: 31.6, total: 181.8 };
      return Response.json({ ...((await response.json()) as object), stats, updating: false });
    });

    render(white);

    const quality = await screen.findByRole('region', { name: 'Repertoire quality' });
    await within(quality).findByText('54');
    expect([within(quality).getByText('96').textContent, within(quality).getByText('32').textContent]).toEqual([
      '96',
      '32',
    ]);
  });

  it('should link to import and repertoire settings', async () => {
    const { white } = await italian();

    render(white);

    expect([
      (await screen.findByRole('link', { name: 'Import a PGN or Lichess study' })).getAttribute('href'),
      screen.getByRole('link', { name: 'Repertoire settings' }).getAttribute('href'),
    ]).toEqual([routes.importInto(white), routes.repertoireSettings(white)]);
  });

  it('should say the repertoire was not found', async () => {
    await inProcessApi({ endpoints: ENDPOINTS });

    render('missing');

    expect((await screen.findByRole('heading', { name: 'Repertoire not found' })).textContent).toBe(
      'Repertoire not found',
    );
    expect(screen.getByRole('button', { name: 'Back to home' })).toBeDefined();
  });

  it('should poll while the repertoire is updating', async () => {
    const { api, white } = await italian();
    api.overrideRoute('GET', '/api/repertoires/:id/overview', async (request) => {
      const response = await api.forward(request);
      return Response.json({ ...((await response.json()) as object), updating: true });
    });

    // the shared render helpers turn polling off, so this one brings its own query client
    renderPolling(
      <QueryClientProvider client={new QueryClient()}>
        <ToastProvider>
          <MemoryRouter initialEntries={[routes.repertoire(white)]}>
            <Routes>
              <Route path={paths.repertoire} element={<RepertoireOverviewScreen />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(api.requestsTo('GET', '/api/repertoires/:id/overview').length).toBeGreaterThan(1), {
      timeout: 4000,
    });
  });

  it('should show a load error instead of no gaps when the gaps cannot be loaded', async () => {
    const { api, white } = await italian();
    api.failRoute('GET', '/api/repertoires/:id/gaps', 500, { error: 'database is locked' });

    render(white);

    expect((await screen.findByText(/^Could not load the gaps/)).textContent).toBe(
      'Could not load the gaps: database is locked',
    );
  });
});

function render(id: string) {
  return renderScreen(<RepertoireOverviewScreen />, { route: routes.repertoire(id), path: paths.repertoire });
}

/** 1.e4 e5 saved; 1…c5 (40%) is the gap. */
async function italian() {
  const explorer = fakeExplorerClient({
    lichess: {
      [START_EPD]: explorerPosition({ e2e4: 1000 }),
      [epdAfter('e4')]: explorerPosition({ e7e5: 600, c7c5: 400 }),
      [epdAfter('e4 e5')]: explorerPosition({ g1f3: 100 }),
      [epdAfter('e4 e5 Nf3')]: explorerPosition({}),
    },
  });
  const api = await inProcessApi({ endpoints: ENDPOINTS, explorer });
  const white = await api.seed.repertoire('white', 'Italian');
  await api.seed.line(white.id, '1.e4 e5 2.Nf3');
  return { api, white: white.id };
}
