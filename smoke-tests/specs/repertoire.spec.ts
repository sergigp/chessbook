import { expect, test, uniqueName } from '../helpers/fixtures';

test('should create a repertoire from the openings header, rename it and set its own coverage depth', async ({
  page,
  request,
}) => {
  const name = uniqueName('Scandinavian');
  const renamed = uniqueName('Scandi');
  await page.goto('/openings');

  await page.getByRole('button', { name: 'Add a repertoire' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a repertoire' });
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByRole('radio', { name: 'Black' }).click();
  await dialog.getByRole('button', { name: 'Create and start building' }).click();
  await expect(page).toHaveURL(/\/build$/);

  const id = new URL(page.url()).pathname.split('/')[2];
  await page.goto(`/openings/${id}/settings`);
  const field = page.getByRole('textbox', { name: 'Name' });
  await field.fill(renamed);
  await field.press('Enter');
  const switcher = page.getByRole('navigation', { name: 'Repertoires' });
  await expect(switcher.getByRole('link', { name: renamed })).toBeVisible();

  const depth = page.getByRole('combobox', { name: 'Coverage depth' });
  const bulletproof = await depth.locator('option', { hasText: 'Bulletproof' }).textContent();
  await depth.selectOption({ label: bulletproof ?? '' });
  await expect(depth.locator('option:checked')).toHaveText(/^Bulletproof/);

  await page.reload();
  await expect(depth.locator('option:checked')).toHaveText(/^Bulletproof/);
  const saved = (await (await request.get('/api/repertoires')).json()) as { name: string; side: string }[];
  expect(saved.filter((repertoire) => repertoire.name === renamed)).toEqual([
    expect.objectContaining({ name: renamed, side: 'black' }),
  ]);
});

test('should delete a repertoire', async ({ page, api }) => {
  const name = uniqueName('Doomed');
  const id = await api.createRepertoire(name, 'white');
  await page.goto(`/openings/${id}`);

  await page.getByRole('link', { name: 'Repertoire settings' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page
    .getByRole('dialog', { name: `Delete ${name}?` })
    .getByRole('button', { name: 'Delete repertoire' })
    .click();

  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(name) })).toHaveCount(0);
});

test('should autofill the gaps of a repertoire and remove the autofilled moves', async ({ page, api }) => {
  const name = uniqueName('Autofilled');
  const id = await api.createRepertoire(name, 'white');
  await api.importPgn(id, '1. e4 *');
  await page.goto(`/openings/${id}`);

  await page.getByRole('button', { name: 'Autofill all gaps' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('All 6 points assigned')).toBeVisible();
  await dialog.getByRole('button', { name: 'Autofill' }).click();
  // the stubbed explorer has recorded answers only for the first moves: autofill stops once the lines become unknown
  await expect(page.getByRole('status').filter({ hasText: /Autofill added \d+ moves?/ })).toBeVisible({
    timeout: 30_000,
  });

  await page.getByRole('link', { name: 'Repertoire settings' }).click();
  await expect(page.getByText(/\d+ moves? were added by autofill\./)).toBeVisible();
  await page.getByRole('button', { name: 'Remove autofilled' }).click();
  await page
    .getByRole('dialog', { name: 'Remove autofilled moves?' })
    .getByRole('button', { name: 'Remove moves' })
    .click();
  await expect(page.getByText('No autofilled moves.')).toBeVisible();
});
