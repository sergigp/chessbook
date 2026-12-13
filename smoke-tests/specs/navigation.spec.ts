import { expect, test } from '../helpers/fixtures';

test('should move between the four sections from the sidebar and land old URLs on the new ones', async ({
  page,
  api,
}) => {
  const white = await api.repertoireId('White openings');
  await page.goto('/');
  const main = page.getByRole('navigation', { name: 'Main' });
  const sections = [
    ['Openings', new RegExp(`/openings/${white}$`)],
    ['My games', /\/games$/],
    ['Settings', /\/settings$/],
    ['Home', /\/$/],
  ] as const;
  for (const [name, url] of sections) {
    await main.getByRole('link', { name }).click();
    await expect(page).toHaveURL(url);
    await expect(main.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
  }

  await page.goto(`/repertoires/${white}/build?line=e2e4`);
  await expect(page).toHaveURL(new RegExp(`/openings/${white}/build\\?line=e2e4$`));
  await page.goto(`/tree?repertoire=${white}`);
  await expect(page).toHaveURL(new RegExp(`/openings/${white}/tree$`));
  await page.goto('/practice?all=true');
  await expect(page).toHaveURL(/\/openings\/practice\?all=true/);
  await page.goto('/train');
  await expect(page).toHaveURL(/\/games\/train$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/openings\/practice\?all=true/);
});
