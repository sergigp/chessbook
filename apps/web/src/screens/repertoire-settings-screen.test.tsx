import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { paths, routes } from '../routes';
import { inProcessApi, parseMoves, type InProcessApi } from '../test-support/in-process-api';
import { renderScreen } from '../test-support/render';
import { RepertoireSettingsScreen } from './repertoire-settings-screen';

const ENDPOINTS = [
  'DELETE /api/repertoires/:id',
  'DELETE /api/repertoires/:id/autofill',
  'GET /api/practice/overview',
  'GET /api/repertoires/:id/gaps',
  'GET /api/repertoires/:id/overview',
  'GET /api/settings',
  'PATCH /api/repertoires/:id',
  'POST /api/games/import-repertoire',
  'POST /api/repertoires/:id/trim',
];

const SETTINGS = paths.repertoireSettings;

describe('RepertoireSettingsScreen', () => {
  it('should rename the repertoire', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });
    const name = await screen.findByRole('textbox', { name: 'Name' });

    await view.user.clear(name);
    await view.user.type(name, '  Giuoco Piano {Enter}');

    await screen.findByText('Saved');
    expect({
      toast: screen.getByText('Saved').textContent,
      sent: api.requestsTo('PATCH', '/api/repertoires/:id').map((request) => request.body),
      saved: (await repertoireNames(api)).at(0),
    }).toEqual({ toast: 'Saved', sent: [{ name: 'Giuoco Piano' }], saved: 'Giuoco Piano' });
  });

  it('should fail to rename to an empty name', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });
    const name = await screen.findByRole('textbox', { name: 'Name' });

    await view.user.clear(name);
    await view.user.type(name, '   {Enter}');

    expect({
      error: screen.getByText('Give it a name').textContent,
      sent: api.requestsTo('PATCH', '/api/repertoires/:id'),
    }).toEqual({ error: 'Give it a name', sent: [] });
  });

  it('should show the error if renaming fails', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    api.failRoute('PATCH', '/api/repertoires/:id', 500, { error: 'database is locked' });
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });
    const name = await screen.findByRole('textbox', { name: 'Name' });

    await view.user.type(name, ' 2{Enter}');

    await screen.findByText('database is locked');
    expect(await repertoireNames(api)).toEqual(['Italian']);
  });

  it('should link to the import screen and the PGN export', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    renderScreen(<RepertoireSettingsScreen />, { route: routes.repertoireSettings(white.id), path: SETTINGS });

    const download = await screen.findByRole('link', { name: 'Download PGN' });
    expect({
      import: screen.getByRole('link', { name: 'Import…' }).getAttribute('href'),
      export: download.getAttribute('href'),
      download: download.hasAttribute('download'),
    }).toEqual({ import: routes.importInto(white.id), export: `/api/repertoires/${white.id}/export`, download: true });
  });

  it('should build the repertoire from my synced games', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ lichessUsername: 'me' });
    const white = await api.seed.repertoire('white', 'Italian');
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });

    await view.user.click(await screen.findByRole('button', { name: 'Import from my games' }));

    await screen.findByText('No new moves: sync your games first, or you already have them all');
    expect(api.requestsTo('POST', '/api/games/import-repertoire').map((request) => request.body)).toEqual([
      { repertoireId: white.id, source: 'all', minGames: 3 },
    ]);
  });

  it('should report the moves built from my games', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    api.overrideRoute('POST', '/api/games/import-repertoire', () => Response.json({ added: 4, removed: 0 }));
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });

    await view.user.click(await screen.findByRole('button', { name: 'Import from my games' }));

    expect((await screen.findByText(/^Added/)).textContent).toBe('Added 4 moves from your games');
  });

  it('should show the error if building from my games fails', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    api.failRoute('POST', '/api/games/import-repertoire', 500, { error: 'database is locked' });
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });

    await view.user.click(await screen.findByRole('button', { name: 'Import from my games' }));

    expect((await screen.findByText(/locked/)).textContent).toBe('database is locked');
  });

  it('should not offer to remove autofilled moves when there are none', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    renderScreen(<RepertoireSettingsScreen />, { route: routes.repertoireSettings(white.id), path: SETTINGS });

    const button = await screen.findByRole('button', { name: 'Remove autofilled' });
    expect({
      disabled: button.hasAttribute('disabled'),
      note: screen.getByText('No autofilled moves.').textContent,
    }).toEqual({
      disabled: true,
      note: 'No autofilled moves.',
    });
  });

  it('should remove autofilled moves after confirming', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    withAutofilledCount(api, 3);
    api.overrideRoute('DELETE', '/api/repertoires/:id/autofill', () => Response.json({ added: 0, removed: 3 }));
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });

    await screen.findByText('3 moves were added by autofill.');
    await view.user.click(screen.getByRole('button', { name: 'Remove autofilled' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove autofilled moves?' });
    await view.user.click(within(dialog).getByRole('button', { name: 'Remove moves' }));

    await screen.findByText('Removed 3 moves');
    expect({
      dialog: screen.queryByRole('dialog'),
      sent: api.requestsTo('DELETE', '/api/repertoires/:id/autofill'),
    }).toEqual({
      dialog: null,
      sent: [{ method: 'DELETE', path: `/api/repertoires/${white.id}/autofill`, query: '', body: undefined }],
    });
  });

  it('should tell the user when there is nothing to trim', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });

    await view.user.click(await screen.findByRole('button', { name: 'Trim…' }));

    await screen.findByText('Nothing to trim: every move is still needed');
    expect({
      dialog: screen.queryByRole('dialog'),
      sent: api.requestsTo('POST', '/api/repertoires/:id/trim').map((request) => request.body),
    }).toEqual({ dialog: null, sent: [{ dryRun: true }] });
  });

  it('should trim the moves a dry run found after confirming', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    api.overrideRoute('POST', '/api/repertoires/:id/trim', () => Response.json({ added: 0, removed: 5 }));
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });

    await view.user.click(await screen.findByRole('button', { name: 'Trim…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Trim 5 moves?' });
    await view.user.click(within(dialog).getByRole('button', { name: 'Trim moves' }));

    await screen.findByText('Trimmed 5 moves');
    expect(api.requestsTo('POST', '/api/repertoires/:id/trim').map((request) => request.body)).toEqual([
      { dryRun: true },
      { dryRun: false },
    ]);
  });

  it('should show the error if trimming fails', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    api.failRoute('POST', '/api/repertoires/:id/trim', 500, { error: 'explorer unavailable' });
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });

    await view.user.click(await screen.findByRole('button', { name: 'Trim…' }));

    expect((await screen.findByText(/unavailable/)).textContent).toBe('explorer unavailable');
  });

  it('should delete the repertoire after confirming and go home', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    await api.seed.repertoire('black', 'Caro-Kann');
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
      routes: { '/': <p>Home</p> },
    });

    await view.user.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Italian?' });
    await view.user.click(within(dialog).getByRole('button', { name: 'Delete repertoire' }));

    await screen.findByText('Deleted Italian');
    expect({ location: view.location().pathname, left: await repertoireNames(api) }).toEqual({
      location: routes.home(),
      left: ['Caro-Kann'],
    });
  });

  it('should keep the repertoire when the delete is cancelled', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });

    await view.user.click(await screen.findByRole('button', { name: 'Delete' }));
    await view.user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect({ dialog: screen.queryByRole('dialog'), left: await repertoireNames(api) }).toEqual({
      dialog: null,
      left: ['Italian'],
    });
  });

  it('should show the error if the delete fails', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    const white = await api.seed.repertoire('white', 'Italian');
    api.failRoute('DELETE', '/api/repertoires/:id', 500, { error: 'Database is locked' });
    const view = renderScreen(<RepertoireSettingsScreen />, {
      route: routes.repertoireSettings(white.id),
      path: SETTINGS,
    });

    await view.user.click(await screen.findByRole('button', { name: 'Delete' }));
    await view.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete repertoire' }));

    await screen.findByText('Database is locked');
    expect(await repertoireNames(api)).toEqual(['Italian']);
  });

  it('should save an own coverage depth from the select', async () => {
    const { api, view } = await openSettings({ coverageThreshold: 1 / 300 });
    const depth = await screen.findByRole('combobox', { name: 'Coverage depth' });

    await view.user.selectOptions(depth, 'Bulletproof · 1 in 400 games');

    await waitFor(() => expect(patches(api)).toEqual([{ coverageThreshold: 1 / 400 }]));
  });

  it('should reset the coverage depth to the global setting', async () => {
    const { api, view } = await openSettings({ coverageThreshold: 1 / 300 });
    const depth = await screen.findByRole('combobox', { name: 'Coverage depth' });
    await view.user.selectOptions(depth, 'Bulletproof · 1 in 400 games');
    await waitFor(() => expect(patches(api)).toHaveLength(1));

    await view.user.selectOptions(depth, 'Use my global setting');

    await waitFor(() => expect(patches(api).at(-1)).toEqual({ coverageThreshold: null }));
  });

  it('should select the own preset if it equals the global setting', async () => {
    const { view } = await openSettings({ coverageThreshold: 1 / 150 });
    const depth = await screen.findByRole('combobox', { name: 'Coverage depth' });

    await view.user.selectOptions(depth, 'Standard · 1 in 150 games');

    await waitFor(() => expect(selected(depth)).toBe('Standard · 1 in 150 games'));
  });

  it('should override and reset the line depth', async () => {
    const { api, view } = await openSettings({});
    const depth = await screen.findByRole('combobox', { name: 'Line depth' });

    await view.user.selectOptions(depth, '7 moves');
    await waitFor(() => expect(selected(depth)).toBe('7 moves'));
    await view.user.selectOptions(depth, 'Use my global setting');

    await waitFor(() => expect(patches(api)).toEqual([{ lineDepth: 7 }, { lineDepth: null }]));
  });
});

async function openSettings(settings: Parameters<InProcessApi['seed']['settings']>[0]) {
  const api = await inProcessApi({ endpoints: ENDPOINTS });
  await api.seed.settings(settings);
  const white = await api.seed.repertoire('white', 'Italian');
  const view = renderScreen(<RepertoireSettingsScreen />, {
    route: routes.repertoireSettings(white.id),
    path: SETTINGS,
  });
  return { api, view };
}

function patches(api: InProcessApi) {
  return api.requestsTo('PATCH', '/api/repertoires/:id').map((request) => request.body);
}

function selected(select: HTMLElement): string | undefined {
  return within(select).getByRole<HTMLOptionElement>('option', { selected: true }).textContent;
}

async function repertoireNames(api: InProcessApi): Promise<string[]> {
  return (await api.read.repertoires()).map((repertoire) => repertoire.name);
}

/** The real overview, reporting `count` autofilled moves (autofill needs a deep explorer setup). */
function withAutofilledCount(api: InProcessApi, count: number): void {
  api.overrideRoute('GET', '/api/repertoires/:id/overview', async (request) => {
    const response = await api.forward(request);
    return Response.json({ ...((await response.json()) as object), autofilledCount: count });
  });
}
