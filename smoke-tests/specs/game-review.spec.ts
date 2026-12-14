import { dragMove } from '../helpers/board';
import { expect, test } from '../helpers/fixtures';

// its sync has to add the games, which every player of the stub shares by id
test.use({ serverGroup: 'game-review' });

test('should review a Chess.com game with clocks, ratings and material and practise a key moment', async ({
  page,
  request,
}) => {
  const username = `hero-${Math.random().toString(36).slice(2, 8)}`;
  await page.goto('/settings');
  await page.getByRole('textbox', { name: 'Chess.com username' }).fill(username);
  await page.getByRole('textbox', { name: 'Chess.com username' }).press('Enter');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My games' }).click();
  await page.getByRole('button', { name: 'Sync now' }).first().click();

  // the older of the two games against villain2: both rated 1174, I won as White
  const row = page.getByRole('row').filter({ hasText: 'villain2' }).filter({ hasText: '1174' });
  await expect(row).toContainText(/\d+(\.\d)?%/, { timeout: 30_000 });
  await row.getByRole('link', { name: 'Review' }).click();

  const mine = page.getByRole('group', { name: 'You' });
  const theirs = page.getByRole('group', { name: 'Opponent' });
  await expect(mine).toContainText(`${username} (1174)`);
  await expect(theirs).toContainText('villain2 (1174)');
  await expect(page.getByText(/^Won · checkmate · 10 min · Nov 30.* · White$/)).toBeVisible();

  await page.getByRole('button', { name: 'First move' }).click();
  await expect(mine).toContainText('10:00');
  await expect(theirs).toContainText('10:00');
  await page.getByRole('button', { name: 'Next move' }).click();
  await expect(mine).toContainText('9:58');
  await page.getByRole('button', { name: 'Last move' }).click();
  await expect(mine.getByTitle(/^Captured:/)).toBeVisible();

  const moments = page.getByRole('list', { name: 'Key moments' });
  await expect(moments).toBeVisible({ timeout: 30_000 });
  const gameId = decodeURIComponent(new URL(page.url()).pathname.split('/').at(-1) ?? '');
  const analysis = (await (await request.get(`/api/games/${encodeURIComponent(gameId)}/analysis`)).json()) as {
    result: { flagged: { bestUci: string }[] };
  };
  const best = analysis.result.flagged[0]?.bestUci ?? '';
  await moments.getByRole('button').first().click();
  await expect(page.getByRole('button', { name: /^Try .+ on the board$/ })).toBeVisible();

  // the engine's best is a legal move the game did not play: trying it is practice
  const answered = page.waitForResponse((response) => response.url().endsWith('/api/train/answers'));
  await dragMove(page, best.slice(0, 2), best.slice(2, 4));
  const card = page.getByRole('region', { name: 'Your line' });
  await expect(card.getByRole('list', { name: 'Engine lines' }).getByRole('button')).toHaveCount(3, {
    timeout: 30_000,
  });
  expect((await answered).status()).toBe(200);
  await expect(card).toContainText('Counted as practice');
  await card.getByRole('button', { name: 'Back to game' }).click();
  await expect(card).toBeHidden();

  await page.getByRole('tab', { name: 'Moves' }).click();
  await expect(page).toHaveURL(/tab=moves/);
  await expect(page.getByTestId('move-time').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Coach' }).click();
  await expect(page.getByText(/^at \d+/)).toBeVisible();
});
