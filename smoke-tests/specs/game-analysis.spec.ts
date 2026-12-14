import { dragMove } from '../helpers/board';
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

  // a move of the summary previews its position on hover and keeps it on click
  const moves = page.getByRole('list', { name: 'Moves' });
  const current = moves.locator('[aria-current="step"]');
  await moves.getByRole('button', { name: 'e4', exact: true }).click();
  const named = page.getByRole('button', { name: '3.Bb5' }).first();
  await named.hover();
  await expect(current).toContainText('Bb5');
  await page.mouse.move(0, 0);
  await expect(current).toContainText('e4');
  await named.click();
  await page.mouse.move(0, 0);
  await expect(current).toContainText('Bb5');

  // leave the game from its start: drag 1.a3, which the game did not play, and analyse it
  await page.getByRole('button', { name: 'First move' }).click();
  await expect(page.getByRole('button', { name: 'First move' })).toBeDisabled();
  await dragMove(page, 'a2', 'a3');
  await expect(moves.getByRole('listitem', { name: 'Variation' })).toHaveText('1.a3');
  await expect(page.getByRole('meter', { name: 'Engine evaluation' })).toHaveAttribute('aria-valuetext', /\d/);
  const lines = page.getByRole('list', { name: 'Engine lines' }).getByRole('button');
  await expect(lines).toHaveCount(5, { timeout: 30_000 });
  await lines.first().click();
  await expect(moves.getByRole('listitem', { name: 'Variation' }).getByRole('button')).not.toHaveCount(1);
  await page.getByRole('button', { name: 'Back to game' }).click();
  await expect(page.getByRole('button', { name: 'Back to game' })).toBeHidden();

  await page.getByRole('textbox', { name: 'Ask your coach' }).fill('What should I do here?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('list', { name: 'Conversation' })).toContainText('Stub answer: look at the centre.');
});
