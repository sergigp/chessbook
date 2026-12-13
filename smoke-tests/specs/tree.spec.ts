import { dragMove } from '../helpers/board';
import { expect, test, uniqueName } from '../helpers/fixtures';

test('should trim a branch from the tree and rebuild it', async ({ page, api }) => {
  const name = uniqueName('Italian');
  const id = await api.createRepertoire(name, 'white');
  await api.importPgn(id, '1. e4 e5 2. Nf3 (2. Nc3) *');
  await page.goto(`/openings/${id}`);
  const sections = page.getByRole('navigation', { name: 'Openings sections' });

  await sections.getByRole('link', { name: 'Tree' }).click();
  const tree = page.getByRole('tree', { name: 'Repertoire tree' });
  await tree.getByRole('button', { name: /2\.Nc3/ }).click();
  await page.getByRole('button', { name: 'Trim branch…' }).click();
  await page.getByRole('dialog', { name: 'Trim 2.Nc3?' }).getByRole('button', { name: 'Trim and rebuild' }).click();

  await expect(page).toHaveURL(/\/build\?line=e2e4,e7e5$/);
  // 2.Nf3 is still saved here: once the builder shows it, it asks whether 2.Bc4 replaces it or joins it
  await expect(page.getByText('Your move', { exact: true })).toBeVisible();
  await dragMove(page, 'f1', 'c4');
  await page.getByRole('button', { name: 'Keep both (add alternative)' }).click();
  await expect(page).toHaveURL(/line=e2e4,e7e5,f1c4/);

  await sections.getByRole('link', { name: 'Tree' }).click();
  await expect(tree.getByRole('button', { name: /2\.Nf3/ })).toBeVisible();
  await expect(tree.getByRole('button', { name: /2\.Bc4/ })).toBeVisible();
  await expect(tree.getByRole('button', { name: /2\.Nc3/ })).toHaveCount(0);
});

test('should practise a line selected in the tree', async ({ page, api }) => {
  const id = await api.createRepertoire(uniqueName('Line'), 'white');
  await api.importPgn(id, '1. e4 e5 2. Nf3 (2. Nc3) *');
  await page.goto(`/openings/${id}/tree`);

  await page
    .getByRole('tree', { name: 'Repertoire tree' })
    .getByRole('button', { name: /2\.Nf3/ })
    .click();
  await page.getByRole('link', { name: 'Practice line' }).click();

  await expect(page).toHaveURL(new RegExp(`/openings/${id}/practice\\?all=true&line=e2e4,e7e5,g1f3$`));
  await expect(page.getByText('Play your first move on the board.')).toBeVisible();
  await dragMove(page, 'e2', 'e4');
  await expect(page.getByLabel('1 correct')).toBeVisible();
});
