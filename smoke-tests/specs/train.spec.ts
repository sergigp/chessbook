import type { Page } from '@playwright/test';
import { dragMove } from '../helpers/board';
import { expect, test } from '../helpers/fixtures';

/** The real Stockfish analyses every position of the six stub games. */
const ANALYSIS_TIMEOUT_MS = 240_000;
/** The real Stockfish's searches of a finished position (refutation, best line, analysis board). */
const SEARCH_TIMEOUT_MS = 60_000;

/** What this spec reads of a puzzle of `POST /api/train/sessions`. */
interface Puzzle {
  readonly id: string;
  readonly kind: string;
  readonly mySide: 'white' | 'black';
  readonly playedUci: string;
  readonly playedSan: string;
  readonly solution: readonly string[];
}

// the sync must add the stub's games: they have the same ids for every player, so no other spec may have synced them
test.use({ serverGroup: 'train' });

test('should train a position from my synced games', async ({ page, api }) => {
  test.setTimeout(ANALYSIS_TIMEOUT_MS + 5 * SEARCH_TIMEOUT_MS);
  const username = `hero-${Math.random().toString(36).slice(2, 8)}`;
  await api.importPgn(await api.repertoireId('White openings'), '1. e4 e5 2. Nf3 Nc6 3. Bc4 *');
  await page.goto('/settings');
  for (const account of ['Chess.com username', 'Lichess username']) {
    await page.getByRole('textbox', { name: account }).fill(username);
    await page.getByRole('textbox', { name: account }).press('Enter');
  }
  const main = page.getByRole('navigation', { name: 'Main' });
  await main.getByRole('link', { name: 'My games' }).click();
  await page.getByRole('button', { name: 'Sync now' }).first().click();
  await expect(page.getByRole('status').filter({ hasText: /6 new games/ })).toBeVisible();

  await page.getByRole('navigation', { name: 'My games sections' }).getByRole('link', { name: 'Train' }).click();
  await expect(page.getByText('All 6 recent games analysed')).toBeVisible({ timeout: ANALYSIS_TIMEOUT_MS });
  const started = page.waitForResponse((response) => response.url().endsWith('/api/train/sessions'));
  await page.getByRole('button', { name: 'Start training' }).click();
  const { puzzles } = (await (await started).json()) as { readonly puzzles: readonly Puzzle[] };

  const target = puzzles.findIndex((puzzle) => puzzle.kind === 'blunder' || puzzle.kind === 'missed-chance');
  const analysed = puzzles.findIndex((_, index) => index !== target);
  expect([target, analysed]).not.toContain(-1);
  for (const [index, puzzle] of puzzles.entries()) {
    await expect(page.getByText(`Position ${index + 1} of ${puzzles.length}`)).toBeVisible();
    await expect(page.getByText('Find a good move')).toBeVisible();
    if (index === target) {
      await failAndExplain(page, puzzle);
    } else {
      await solve(page, puzzle);
      if (index === analysed) await analyse(page);
    }
    const failed = index >= target ? 1 : 0;
    await expect(page.getByText(`${index + 1} done · ${index + 1 - failed} solved · ${failed} failed`)).toBeVisible();
    await page.getByRole('button', { name: 'Next position' }).click();
  }

  await expect(page.getByRole('heading', { name: `Solved ${puzzles.length - 1} of ${puzzles.length}` })).toBeVisible();
  await expect(page.getByText(/^Accuracy \d+%$/)).toBeVisible();
  await page.getByRole('button', { name: 'Back to Train' }).click();
  await expect(page.getByRole('button', { name: 'Start training' })).toBeVisible();
});

/** Plays the solution, its further moves after the engine's replies, and checks the feedback and the answer. */
async function solve(page: Page, puzzle: Puzzle): Promise<void> {
  const answered = page.waitForRequest((request) => request.url().endsWith('/api/train/answers'));
  await play(page, puzzle, puzzle.solution[0] ?? '');
  for (let step = 2; step < puzzle.solution.length; step += 2) {
    await expect(page.getByText('Find a good move')).toBeHidden();
    await expect(page.getByText('Find a good move')).toBeVisible();
    await play(page, puzzle, puzzle.solution[step] ?? '');
  }
  await expect(page.getByText('Best', { exact: true })).toBeVisible();
  await expect(page.getByText(/In the game you played .+ vs /)).toBeVisible();
  await expect(page.getByRole('link', { name: /^Analyse on / })).toBeVisible();
  expect((await answered).postDataJSON()).toEqual({ puzzleId: puzzle.id, grade: 'best' });
}

/** Repeats the game's mistake: the scores, the refutation, and showing it on the analysis board. */
async function failAndExplain(page: Page, puzzle: Puzzle): Promise<void> {
  await play(page, puzzle, puzzle.playedUci);
  await expect(page.getByText(/^Your move .+: .+ · Best .+: .+/)).toBeVisible({ timeout: SEARCH_TIMEOUT_MS });
  await expect(page.getByText(/^Refutation: /)).toBeVisible({ timeout: SEARCH_TIMEOUT_MS });
  await page.getByRole('button', { name: 'Show on board' }).click();
  await expect(page.getByRole('list', { name: 'Moves' }).getByRole('button').first()).toHaveText(puzzle.playedSan);
}

/** The analysis board of a finished position: plays an engine line on it. */
async function analyse(page: Page): Promise<void> {
  await expect(page.getByRole('meter', { name: 'Engine evaluation' })).toBeVisible();
  const line = page.getByRole('list', { name: 'Engine lines' }).getByRole('button').first();
  await line.click({ timeout: SEARCH_TIMEOUT_MS });
  await expect(page.getByRole('list', { name: 'Moves' }).getByRole('button').first()).toBeVisible();
}

async function play(page: Page, puzzle: Puzzle, uci: string): Promise<void> {
  await dragMove(page, uci.slice(0, 2), uci.slice(2, 4), puzzle.mySide);
}
