import { expect, test } from '../helpers/fixtures';

test('should analyse synced games with the engine and show the analysis of one', async ({ page }) => {
  const username = `hero-${Math.random().toString(36).slice(2, 8)}`;
  await page.goto('/settings');
  await page.getByRole('textbox', { name: 'Lichess username' }).fill(username);
  await page.getByRole('textbox', { name: 'Lichess username' }).press('Enter');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My games' }).click();
  await page.getByRole('button', { name: 'Sync now' }).first().click();

  const row = page.getByRole('row').filter({ hasText: 'rival1' });
  await expect(row).toContainText(/\d+(\.\d)?%/, { timeout: 30_000 });
  await row.getByRole('link', { name: 'Review' }).click();

  await expect(page.getByText('my accuracy')).toBeVisible();
  await expect(page.getByText(/^\d+ Blunders?$/)).toBeVisible();
  await expect(page.getByRole('img', { name: 'Winning chances over the game' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mistakes' })).toBeVisible();
  await expect(page.getByText('a solid game')).toBeVisible({ timeout: 30_000 });

  await page.getByRole('textbox', { name: 'Ask your coach' }).fill('What should I do here?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('list', { name: 'Conversation' })).toContainText('Stub answer: look at the centre.');
});
