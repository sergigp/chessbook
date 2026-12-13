import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@chessbook/domain/settings/settings';
import { LineDepth } from '@chessbook/domain/settings/line-depth';
import { fakeGameSource } from '@chessbook/server/testing/fake-game-source';
import { routes } from '../routes';
import { inProcessApi } from '../test-support/in-process-api';
import { renderApp, renderScreen } from '../test-support/render';
import { SettingsScreen } from './settings-screen';

const ENDPOINTS = [
  'GET /api/analysis/status',
  'GET /api/games/ratings',
  'GET /api/settings',
  'PATCH /api/settings',
  'POST /api/practice/reset',
];

describe('SettingsScreen', () => {
  it('should show the settings groups in order', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });

    renderScreen(<SettingsScreen />, { route: routes.settings() });

    await screen.findByDisplayValue('1500');
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Rating',
      'Repertoire building',
      'Practice',
      'Board and appearance',
      'Game analysis',
      'Online accounts',
      'Reset all learning',
    ]);
  });

  it('should save the auto sync interval and turn the AI coach off', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });
    await screen.findByText(/Claude CLI ready/);

    await view.user.click(
      within(screen.getByRole('radiogroup', { name: 'Sync games automatically' })).getByRole('radio', { name: '3 h' }),
    );
    await view.user.click(screen.getByRole('switch', { name: /AI coach/ }));

    await waitFor(async () =>
      expect(await api.read.settings()).toMatchObject({ autoSyncMinutes: 180, aiCoach: false }),
    );
  });

  it('should say the Claude CLI is missing', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    api.server.coach.setStatus('missing');

    renderScreen(<SettingsScreen />, { route: routes.settings() });

    expect(await screen.findByText(/Claude CLI not found: install it and sign in to get AI coaching/)).toBeDefined();
  });

  it('should save a coverage depth from the select', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });
    await screen.findByDisplayValue('1500');

    await pick(view.user, 'Coverage depth', 'Tournament ready · 1 in 300 games');

    await waitFor(async () => expect((await api.read.settings()).coverageThreshold).toBe(1 / 300));
    expect(selectedIn('Coverage depth')).toBe('Tournament ready · 1 in 300 games');
  });

  it('should show a custom coverage depth as a disabled selected option', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true, coverageThreshold: 1 / 42 });

    renderScreen(<SettingsScreen />, { route: routes.settings() });

    const custom = await screen.findByRole<HTMLOptionElement>('option', { name: 'Custom · 1 in 42 games' });
    expect({ selected: selectedIn('Coverage depth'), disabled: custom.disabled }).toEqual({
      selected: 'Custom · 1 in 42 games',
      disabled: true,
    });
  });

  it('should save a line depth from the select', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });
    await screen.findByDisplayValue('1500');

    await pick(view.user, 'Line depth', '7 moves');

    await waitFor(async () => expect((await api.read.settings()).lineDepth).toBe(7));
  });

  it('should switch the theme from settings', async () => {
    const api = await inProcessApi();
    await api.seed.settings({ onboarded: true });
    const view = renderApp(routes.settings());
    await screen.findByDisplayValue('1500');

    await view.user.click(radioIn('Theme', 'Light'));

    await waitFor(async () => expect((await api.read.settings()).theme).toBe('light'));
    expect({
      theme: document.documentElement.dataset.theme,
      sent: api.requestsTo('PATCH', '/api/settings').map((request) => request.body),
    }).toEqual({ theme: 'light', sent: [{ theme: 'light' }] });
  });

  it('should restore the theme if saving it fails', async () => {
    const api = await inProcessApi();
    await api.seed.settings({ onboarded: true });
    api.failRoute('PATCH', '/api/settings', 500);
    const view = renderApp(routes.settings());
    await screen.findByDisplayValue('1500');

    await view.user.click(radioIn('Theme', 'Light'));

    await screen.findByText('Server error');
    expect({ theme: document.documentElement.dataset.theme, dark: checkedIn('Theme') }).toEqual({
      theme: 'dark',
      dark: 'Dark',
    });
  });

  it('should show the saved settings', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true, dailyGoal: 25, sound: false, lichessUsername: 'magnus' });

    renderScreen(<SettingsScreen />, { route: routes.settings() });

    await screen.findByDisplayValue('magnus');
    expect({
      dailyGoal: screen.getByRole('button', { name: 'Decrease value' }).nextElementSibling?.textContent,
      sound: screen.getByRole('switch', { name: /Sounds/ }).getAttribute('aria-checked'),
      animation: checkedIn('Piece animation'),
      practiceMode: checkedIn('Practice mode'),
      coverage: selectedIn('Coverage depth'),
    }).toEqual({
      dailyGoal: '25',
      sound: 'false',
      animation: 'Normal',
      practiceMode: expect.stringContaining('Individual moves') as string,
      coverage: 'Standard · 1 in 150 games',
    });
  });

  it('should save each changed setting and keep it after a reload', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });
    await screen.findByDisplayValue('1500');

    await view.user.click(radioIn('Rating platform', 'Chess.com'));
    await view.user.click(radioIn('Time control', 'Rapid'));
    await pick(view.user, 'Coverage depth', 'Tournament ready · 1 in 300 games');
    await view.user.click(radioIn('Practice mode', /Complete lines \(every time\)/));
    await view.user.click(screen.getByRole('button', { name: 'Increase value' }));
    await view.user.click(radioIn('Pause after playing a move', 'After mistakes'));
    await view.user.click(screen.getByRole('switch', { name: /Sounds/ }));
    await view.user.click(radioIn('Piece animation', 'Slow'));
    await commitText(view.user, 'Chess.com username', 'hikaru');
    await commitText(view.user, 'Lichess username', 'drnykterstein');
    await waitFor(() => expect(api.requestsTo('PATCH', '/api/settings')).toHaveLength(10));

    expect({
      sent: api.requestsTo('PATCH', '/api/settings').map((request) => request.body),
      saved: await api.read.settings(),
    }).toEqual({
      sent: [
        { ratingSystem: 'chesscom' },
        { timeControl: 'rapid' },
        { coverageThreshold: 1 / 300 },
        { practiceMode: 'lines-every-time' },
        { dailyGoal: 11 },
        { pauseAfterMove: 'mistakes' },
        { sound: false },
        { animation: 'slow' },
        { chesscomUsername: 'hikaru' },
        { lichessUsername: 'drnykterstein' },
      ],
      saved: {
        ...DEFAULT_SETTINGS,
        onboarded: true,
        ratingSystem: 'chesscom',
        timeControl: 'rapid',
        coverageThreshold: 1 / 300,
        practiceMode: 'lines-every-time',
        dailyGoal: 11,
        pauseAfterMove: 'mistakes',
        sound: false,
        animation: 'slow',
        chesscomUsername: 'hikaru',
        lichessUsername: 'drnykterstein',
      },
    });
  });

  it('should send only the changed line depth', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });
    await screen.findByDisplayValue('1500');

    await pick(view.user, 'Line depth', '7 moves');

    await waitFor(() => expect(selectedIn('Line depth')).toEqual('7 moves'));
    expect(api.requestsTo('PATCH', '/api/settings').map((request) => request.body)).toEqual([{ lineDepth: 7 }]);
  });

  it('should show a custom line depth as read-only', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true, lineDepth: LineDepth.parse(8) });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });

    const custom = await screen.findByRole<HTMLOptionElement>('option', { name: 'Custom · 8 moves' });

    expect({ selected: selectedIn('Line depth'), disabled: custom.disabled, view: view.location().pathname }).toEqual({
      selected: 'Custom · 8 moves',
      disabled: true,
      view: routes.settings(),
    });
    expect(api.requestsTo('PATCH', '/api/settings')).toEqual([]);
  });

  it('should save the rating when the slider is released', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    renderScreen(<SettingsScreen />, { route: routes.settings() });
    const slider = await screen.findByRole('slider', { name: 'Rating' });

    fireEvent.change(slider, { target: { value: '1800' } });
    fireEvent.pointerUp(slider);

    await waitFor(() => expect(api.requestsTo('PATCH', '/api/settings')).toHaveLength(1));
    expect({
      shown: screen.getByText('1800', { selector: 'output' }).textContent,
      sent: api.requestsTo('PATCH', '/api/settings').map((request) => request.body),
      saved: (await api.read.settings()).rating,
    }).toEqual({ shown: '1800', sent: [{ rating: 1800 }], saved: 1800 });
  });

  it('should save the winning threshold', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });
    await screen.findByDisplayValue('1500');

    await view.user.click(await screen.findByRole('radio', { name: '+2.0' }));

    await waitFor(() => expect(api.requestsTo('PATCH', '/api/settings')).toHaveLength(1));
    expect({
      checked: checkedIn('Winning threshold'),
      sent: api.requestsTo('PATCH', '/api/settings').map((request) => request.body),
      saved: (await api.read.settings()).winningThreshold,
    }).toEqual({ checked: '+2.0', sent: [{ winningThreshold: 2 }], saved: 2 });
  });

  it('should clear a username when its field is emptied', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true, lichessUsername: 'magnus' });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });
    const field = await screen.findByDisplayValue('magnus');

    await view.user.clear(field);
    await view.user.keyboard('{Enter}');

    await waitFor(() => expect(api.requestsTo('PATCH', '/api/settings')).toHaveLength(1));
    expect({
      sent: api.requestsTo('PATCH', '/api/settings').map((request) => request.body),
      saved: (await api.read.settings()).lichessUsername,
    }).toEqual({ sent: [{ lichessUsername: null }], saved: undefined });
  });

  it('should fail to save an invalid username', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });
    const field = await screen.findByRole('textbox', { name: 'Lichess username' });

    await view.user.type(field, 'not a name!{Enter}');
    await view.user.tab();

    expect({
      error: screen.queryByText('Invalid username') !== null,
      sent: api.requestsTo('PATCH', '/api/settings'),
    }).toEqual({ error: true, sent: [] });
  });

  it('should roll back a setting and show the error if saving fails', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    api.failRoute('PATCH', '/api/settings', 500, { error: 'disk full' });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });
    await screen.findByDisplayValue('1500');

    await view.user.click(screen.getByRole('switch', { name: /Sounds/ }));

    await screen.findByText('disk full');
    expect({
      sound: screen.getByRole('switch', { name: /Sounds/ }).getAttribute('aria-checked'),
      saved: (await api.read.settings()).sound,
    }).toEqual({ sound: 'true', saved: true });
  });

  it('should not go below a daily goal of 1', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true, dailyGoal: 1 });
    renderScreen(<SettingsScreen />, { route: routes.settings() });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Decrease value' }).hasAttribute('disabled')).toBe(true),
    );
  });

  it('should detect the rating from Chess.com and let the user pick another time control', async () => {
    const api = await inProcessApi({
      endpoints: ENDPOINTS,
      gameSources: [
        fakeGameSource('lichess'),
        fakeGameSource('chesscom', [], { blitz: 1720, rapid: 1810, bullet: 3400 }),
      ],
    });
    await api.seed.settings({ onboarded: true, chesscomUsername: 'hikaru' });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });

    await view.user.click(await screen.findByRole('button', { name: 'Detect from Chess.com' }));
    await screen.findByText('hikaru on Chess.com:');
    await view.user.click(screen.getByRole('button', { name: 'Bullet 3400' }));
    await waitFor(() => expect(api.requestsTo('PATCH', '/api/settings')).toHaveLength(2));

    expect({
      chips: screen
        .getAllByRole('button', { pressed: undefined })
        .filter((button) => button.hasAttribute('aria-pressed'))
        .map((button) => `${button.textContent} ${button.getAttribute('aria-pressed')}`),
      sent: api.requestsTo('PATCH', '/api/settings').map((request) => request.body),
    }).toEqual({
      chips: ['Bullet 3400 true', 'Blitz 1720 false', 'Rapid 1810 false'],
      sent: [
        { rating: 1810, ratingSystem: 'chesscom', timeControl: 'rapid' },
        { rating: 3200, ratingSystem: 'chesscom', timeControl: 'bullet' },
      ],
    });
  });

  it('should tell the user when Chess.com has no ratings', async () => {
    const api = await inProcessApi({
      endpoints: ENDPOINTS,
      gameSources: [fakeGameSource('lichess'), fakeGameSource('chesscom', [], {})],
    });
    await api.seed.settings({ onboarded: true, chesscomUsername: 'hikaru' });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });

    await view.user.click(await screen.findByRole('button', { name: 'Detect from Chess.com' }));

    expect((await screen.findByText(/^No rated games/)).textContent).toBe('No rated games found on Chess.com.');
    expect(api.requestsTo('PATCH', '/api/settings')).toEqual([]);
  });

  it('should show the error if rating detection fails', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true, chesscomUsername: 'hikaru' });
    api.failRoute('GET', '/api/games/ratings', 502, { error: 'Chess.com is down' });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });

    await view.user.click(await screen.findByRole('button', { name: 'Detect from Chess.com' }));

    expect((await screen.findByText(/is down/)).textContent).toBe('Chess.com is down');
  });

  it('should not offer rating detection without a Chess.com username', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    renderScreen(<SettingsScreen />, { route: routes.settings() });

    await screen.findByDisplayValue('1500');
    expect(screen.queryByRole('button', { name: 'Detect from Chess.com' })).toBeNull();
  });

  it('should reset all learning after confirming', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });

    await view.user.click(await screen.findByRole('button', { name: 'Reset learning' }));
    const dialog = screen.getByRole('dialog', { name: 'Reset all learning?' });
    await view.user.click(within(dialog).getByRole('button', { name: 'Reset learning' }));

    await screen.findByText('Learning progress reset');
    expect({ dialog: screen.queryByRole('dialog'), sent: api.requestsTo('POST', '/api/practice/reset') }).toEqual({
      dialog: null,
      sent: [{ method: 'POST', path: '/api/practice/reset', query: '', body: undefined }],
    });
  });

  it('should keep learning when the reset is cancelled', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });

    await view.user.click(await screen.findByRole('button', { name: 'Reset learning' }));
    await view.user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect({ dialog: screen.queryByRole('dialog'), sent: api.requestsTo('POST', '/api/practice/reset') }).toEqual({
      dialog: null,
      sent: [],
    });
  });

  it('should show the error if the reset fails', async () => {
    const api = await inProcessApi({ endpoints: ENDPOINTS });
    await api.seed.settings({ onboarded: true });
    api.failRoute('POST', '/api/practice/reset', 500, { error: 'Database is locked' });
    const view = renderScreen(<SettingsScreen />, { route: routes.settings() });

    await view.user.click(await screen.findByRole('button', { name: 'Reset learning' }));
    await view.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reset learning' }));

    await screen.findByText('Database is locked');
    expect(within(screen.getByRole('dialog')).getByRole('heading').textContent).toBe('Reset all learning?');
  });
});

function radioIn(group: string, name: string | RegExp): HTMLElement {
  return within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name });
}

function checkedIn(group: string): string | null {
  return within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { checked: true }).textContent;
}

function pick(user: ReturnType<typeof renderScreen>['user'], label: string, option: string) {
  return user.selectOptions(screen.getByRole('combobox', { name: label }), option);
}

function selectedIn(label: string): string | null {
  const select = screen.getByRole('combobox', { name: label });
  return within(select).getByRole('option', { selected: true }).textContent;
}

async function commitText(user: ReturnType<typeof renderScreen>['user'], label: string, value: string) {
  await user.type(screen.getByRole('textbox', { name: label }), `${value}{Enter}`);
}
