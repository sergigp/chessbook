import { readFileSync } from 'node:fs';
import { expect, test, uniqueName } from '../helpers/fixtures';

test('should keep settings across a reload', async ({ page, request }) => {
  await page.goto('/settings');

  await page.getByRole('radiogroup', { name: 'Rating platform' }).getByRole('radio', { name: 'Chess.com' }).click();
  await page.getByRole('radiogroup', { name: 'Time control' }).getByRole('radio', { name: 'Rapid' }).click();
  await page.getByRole('radiogroup', { name: 'Piece animation' }).getByRole('radio', { name: 'Fast' }).click();
  await page.getByRole('radiogroup', { name: 'Winning threshold' }).getByRole('radio', { name: '+2.0' }).click();
  await page.getByRole('combobox', { name: 'Line depth' }).selectOption({ label: '7 moves' });
  await page.getByRole('button', { name: 'Increase value' }).click();
  await page.getByRole('button', { name: 'Increase value' }).click();
  await page.getByRole('textbox', { name: 'Lichess username' }).fill('hero');
  await page.getByRole('textbox', { name: 'Lichess username' }).press('Enter');
  // each change saves on its own: wait until the last one landed before reloading
  await expect
    .poll(async () => (await (await request.get('/api/settings')).json()) as Record<string, unknown>)
    .toMatchObject({
      ratingSystem: 'chesscom',
      timeControl: 'rapid',
      animation: 'fast',
      winningThreshold: 2,
      lineDepth: 7,
      dailyGoal: 12,
      lichessUsername: 'hero',
    });

  await page.reload();

  await expect(
    page.getByRole('radiogroup', { name: 'Rating platform' }).getByRole('radio', { name: 'Chess.com' }),
  ).toBeChecked();
  await expect(
    page.getByRole('radiogroup', { name: 'Time control' }).getByRole('radio', { name: 'Rapid' }),
  ).toBeChecked();
  await expect(
    page.getByRole('radiogroup', { name: 'Piece animation' }).getByRole('radio', { name: 'Fast' }),
  ).toBeChecked();
  await expect(
    page.getByRole('radiogroup', { name: 'Winning threshold' }).getByRole('radio', { name: '+2.0' }),
  ).toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Line depth' }).locator('option:checked')).toHaveText('7 moves');
  await expect(page.getByRole('status').filter({ hasText: /^12$/ })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Lichess username' })).toHaveValue('hero');
});

test('should keep the theme chosen in settings across a reload', async ({ page, request }) => {
  await page.goto('/settings');

  await page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'Light' }).click();
  await expect
    .poll(async () => ((await (await request.get('/api/settings')).json()) as Record<string, unknown>).theme)
    .toBe('light');

  await page.reload();

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'Light' })).toBeChecked();
});

test('should export a repertoire as a PGN download', async ({ page, api }) => {
  const name = uniqueName('Exported');
  const id = await api.createRepertoire(name, 'white');
  await api.importPgn(id, '1. e4 e5 2. Nf3 Nc6 3. Bc4 *');
  await page.goto(`/openings/${id}/settings`);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PGN' }).click(),
  ]);

  expect(download.suggestedFilename()).toBe(`${name}.pgn`);
  const pgn = readFileSync(await download.path(), 'utf8');
  expect(pgn).toContain('1. e4 e5 2. Nf3 Nc6 3. Bc4');
});
