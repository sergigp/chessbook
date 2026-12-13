import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { routes } from '../../routes';
import { inProcessApi } from '../../test-support/in-process-api';
import { renderApp } from '../../test-support/render';

describe('Openings section', () => {
  it('should open the first White repertoire from the openings landing', async () => {
    const api = await onboarded();
    await api.seed.repertoire('black', 'Sicilian');
    const white = await api.seed.repertoire('white', 'Italian');

    const view = renderApp(routes.openings());

    await waitFor(() => expect(view.location().pathname).toBe(routes.repertoire(white.id)));
  });

  it('should offer to add a repertoire if there are none', async () => {
    await onboarded();

    renderApp(routes.openings());

    expect((await screen.findByRole('heading', { name: 'No repertoires yet' })).textContent).toBe('No repertoires yet');
    expect(screen.getByRole('button', { name: 'Add a repertoire' })).toBeDefined();
  });

  it('should create a repertoire from the header and open its builder', async () => {
    const api = await onboarded();
    const white = await api.seed.repertoire('white', 'Italian');
    const view = renderApp(routes.repertoire(white.id));

    await view.user.click(await screen.findByRole('button', { name: 'Add a repertoire' }));
    await view.user.type(screen.getByPlaceholderText('Sicilian Najdorf'), 'Caro-Kann');
    await view.user.click(screen.getByRole('button', { name: 'Create and start building' }));

    await waitFor(() => expect(view.location().pathname).toBe(routes.build('id-2')));
    expect(api.requestsTo('POST', '/api/repertoires').map((request) => request.body)).toEqual([
      { name: 'Caro-Kann', side: 'white' },
    ]);
  });

  it('should not create a repertoire with a blank name', async () => {
    const api = await onboarded();
    const white = await api.seed.repertoire('white', 'Italian');
    const view = renderApp(routes.repertoire(white.id));

    await view.user.click(await screen.findByRole('button', { name: 'Add a repertoire' }));
    await view.user.type(screen.getByPlaceholderText('Sicilian Najdorf'), '   {Enter}');

    expect(screen.getByRole('button', { name: 'Create and start building' }).hasAttribute('disabled')).toBe(true);
    expect(api.requestsTo('POST', '/api/repertoires')).toEqual([]);
  });

  it('should say if the repertoires cannot be loaded', async () => {
    const api = await onboarded();
    api.failRoute('GET', '/api/repertoires', 500, { error: 'disk full' });

    renderApp(routes.openings());

    expect(await screen.findByRole('heading', { name: 'Could not load your repertoires' })).toBeDefined();
    expect(screen.getByText('disk full')).toBeDefined();
  });

  it('should switch repertoire keeping the section', async () => {
    const api = await onboarded();
    const white = await api.seed.repertoire('white', 'Italian');
    const black = await api.seed.repertoire('black', 'Sicilian');
    const view = renderApp(`${routes.tree(white.id)}?line=e2e4`);

    await view.user.click(await within(switcher()).findByRole('link', { name: 'Sicilian' }));

    expect(`${view.location().pathname}${view.location().search}`).toBe(routes.tree(black.id));
  });

  it('should open the overview when switching from settings', async () => {
    const api = await onboarded();
    const white = await api.seed.repertoire('white', 'Italian');
    const black = await api.seed.repertoire('black', 'Sicilian');
    const view = renderApp(routes.repertoireSettings(white.id));

    await view.user.click(await within(switcher()).findByRole('link', { name: 'Sicilian' }));

    expect(view.location().pathname).toBe(routes.repertoire(black.id));
  });

  it('should show the due count on the Practice tab and mark the current tab', async () => {
    const api = await onboarded();
    const white = await api.seed.repertoire('white', 'Italian');
    await api.seed.line(white.id, '1.e4 e5 2.Nf3');

    renderApp(routes.tree(white.id));

    const tabs = screen.getByRole('navigation', { name: 'Openings sections' });
    await within(tabs).findByLabelText('2 due');
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('aria-current')]),
    ).toEqual([
      ['Overview', null],
      ['Build', null],
      ['Practice2', null],
      ['Tree', 'page'],
    ]);
    expect(within(switcher()).getByRole('link', { name: 'Italian' }).getAttribute('aria-current')).toBe('page');
  });
});

function switcher(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Repertoires' });
}

async function onboarded() {
  const api = await inProcessApi();
  await api.seed.settings({ onboarded: true });
  return api;
}
