import { expect, test, uniqueName } from '../helpers/fixtures';

test('should import a pasted PGN and a Lichess study into a repertoire', async ({ page, api, externalServices }) => {
  const name = uniqueName('Imported');
  const id = await api.createRepertoire(name, 'white');
  await page.goto(`/openings/${id}`);

  await page.getByRole('link', { name: 'Import a PGN or Lichess study' }).click();

  await expect(page.getByRole('heading', { name: 'Import moves' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Or paste PGN' }).fill('1. e4 e5 2. Nf3 Nc6 (2... d6 3. d4) 3. Bc4 *');
  await page.getByRole('button', { name: 'Import moves' }).click();
  await expect(page.getByRole('heading', { name: '7 moves added' })).toBeVisible();

  await page.getByRole('button', { name: 'Import more' }).click();
  await page.getByRole('radio', { name: /Lichess study/ }).click();
  await page.getByRole('textbox', { name: 'Study URL' }).fill('https://lichess.org/study/e2eStudy');
  await page.getByRole('button', { name: 'Import study' }).click();
  await expect(page.getByRole('heading', { name: '12 moves added' })).toBeVisible();
  await expect(page.getByRole('definition').first()).toHaveText('2'); // games read: both chapters
  expect(externalServices.requests).toContain('GET /lichess/api/study/e2eStudy.pgn');

  await page.getByRole('button', { name: 'Back to the repertoire' }).click();
  await page.getByRole('navigation', { name: 'Openings sections' }).getByRole('link', { name: 'Tree' }).click();
  const tree = page.getByRole('tree', { name: 'Repertoire tree' });
  await expect(tree.getByRole('button', { name: /3\.Bc4/ })).toBeVisible();
  await expect(tree.getByRole('button', { name: /4\.c3/ })).toBeVisible();
});
