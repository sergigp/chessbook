import { expect, test } from '../helpers/fixtures';

test('should sync games, filter those that left the repertoire and review one', async ({ page, api }) => {
  // the stub knows any "hero-…" player (see stubs/external-services.ts): a name of its own keeps this test's games
  // apart from an earlier run on the same server
  const username = `hero-${Math.random().toString(36).slice(2, 8)}`;
  await api.importPgn(await api.repertoireId('White openings'), '1. e4 e5 2. Nf3 Nc6 3. Bc4 *');
  await page.goto('/settings');
  for (const account of ['Chess.com username', 'Lichess username']) {
    await page.getByRole('textbox', { name: account }).fill(username);
    await page.getByRole('textbox', { name: account }).press('Enter');
  }

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My games' }).click();
  await expect(page.getByText(`${username} on Lichess, ${username} on Chess.com`)).toBeVisible();
  await page.getByRole('button', { name: 'Sync now' }).first().click();

  // 3 Chess.com + 3 Lichess games; two leave the White repertoire (1.d4 instead of 1.e4, 3.Bb5 instead of 3.Bc4)
  await expect(page.getByRole('status').filter({ hasText: /6 new games: 2 mistakes/ })).toBeVisible();
  await page.getByRole('button', { name: 'Left repertoire 2' }).click();
  // wait for the filter: before it applies two games are against villain2
  await expect(page.getByRole('row').filter({ hasText: 'villain2' })).toHaveCount(1);
  const villain = page.getByRole('row').filter({ hasText: 'villain2' });
  await expect(villain).toContainText(username);
  await expect(villain).toContainText('villain2');
  // anywhere on the row opens the game: here the opponent's cell
  await page.getByRole('row').filter({ hasText: 'rival1' }).getByRole('cell').first().click();

  await expect(page.getByText(/You played 3\.Bb5, repertoire says Bc4/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Practice line' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'My games' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open on Lichess' })).toHaveAttribute(
    'href',
    'https://lichess.org/hero0001',
  );
});
