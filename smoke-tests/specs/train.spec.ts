import { dragMove } from '../helpers/board';
import { expect, test } from '../helpers/fixtures';

/** The real Stockfish analyses every position of the six stub games. */
const ANALYSIS_TIMEOUT_MS = 240_000;

/** What this spec reads of `POST /api/train/sessions`. */
interface Session {
  readonly puzzles: readonly { id: string; mySide: 'white' | 'black'; solution: readonly string[] }[];
}

// the sync must add the stub's games: they have the same ids for every player, so no other spec may have synced them
test.use({ serverGroup: 'train' });

test('should train a position from my synced games', async ({ page, api }) => {
  test.setTimeout(ANALYSIS_TIMEOUT_MS + 30_000);
  const username = `hero-${Math.random().toString(36).slice(2, 8)}`;
  await api.importPgn(await api.repertoireId('White openings'), '1. e4 e5 2. Nf3 Nc6 3. Bc4 *');
  await page.goto('/settings');
  for (const account of ['Chess.com username', 'Lichess username']) {
    await page.getByRole('textbox', { name: account }).fill(username);
    await page.getByRole('textbox', { name: account }).press('Enter');
  }
  const main = page.getByRole('navigation', { name: 'Main' });
  await main.getByRole('link', { name: 'My games' }).click();
  await page.getByRole('button', { name: 'Sync games' }).first().click();
  await expect(page.getByRole('status').filter({ hasText: /6 new games/ })).toBeVisible();

  await main.getByRole('link', { name: 'Train' }).click();
  await expect(page.getByText('All 6 recent games analysed')).toBeVisible({ timeout: ANALYSIS_TIMEOUT_MS });
  const started = page.waitForResponse((response) => response.url().endsWith('/api/train/sessions'));
  await page.getByRole('button', { name: 'Start training' }).click();
  const [puzzle] = ((await (await started).json()) as Session).puzzles;
  const solution = puzzle?.solution[0] ?? '';
  await expect(page.getByText('Find a good move')).toBeVisible();
  const answered = page.waitForRequest((request) => request.url().endsWith('/api/train/answers'));
  await dragMove(page, solution.slice(0, 2), solution.slice(2, 4), puzzle?.mySide);

  // a forcing line asks its further moves after the engine's reply
  for (let step = 2; step < (puzzle?.solution.length ?? 0); step += 2) {
    await expect(page.getByText('Find a good move')).toBeHidden();
    await expect(page.getByText('Find a good move')).toBeVisible();
    const next = puzzle?.solution[step] ?? '';
    await dragMove(page, next.slice(0, 2), next.slice(2, 4), puzzle?.mySide);
  }
  await expect(page.getByText('Best', { exact: true })).toBeVisible();
  await expect(page.getByText(/In the game you played .+ vs /)).toBeVisible();
  await expect(page.getByRole('link', { name: /Open the game on/ })).toBeVisible();
  expect((await answered).postDataJSON()).toEqual({ puzzleId: puzzle?.id, grade: 'best' });
});
