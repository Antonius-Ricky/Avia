import { expect, test, type Page } from '@playwright/test';

/** Route finding on the map, and the help request as the guard receives it. */

const directions = (page: Page) => page.getByRole('region', { name: 'Petunjuk jalan' });

test('gives directions across floors from the form', async ({ page }) => {
  await page.goto('/id/map');
  await page.getByLabel('Dari', { exact: true }).selectOption('j1a');
  await page.getByLabel('Ke', { exact: true }).selectOption('k3c');
  await page.getByRole('button', { name: 'Tampilkan rute' }).click();

  await expect(directions(page)).toContainText('Naik lift ke Lantai 3.');
  await expect(directions(page)).toContainText('Lift Timur (Blok J) rusak');
  await expect(directions(page)).toContainText('Ruang K3C ada di sebelah');
  await expect(page.getByRole('group', { name: 'Denah Lantai 1' }).getByTestId('route-line')).toHaveCount(1);
  await expect(page).toHaveURL(/from=j1a&to=k3c/);

  await page.getByRole('button', { name: 'Lantai 3', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Denah Lantai 3' }).getByTestId('route-line')).toHaveCount(1);
});

test('asks for both ends of the route', async ({ page }) => {
  await page.goto('/id/map');
  await page.getByRole('button', { name: 'Tampilkan rute' }).click();
  await expect(page.getByRole('form', { name: 'Cari rute' }).getByRole('alert')).toContainText('posisi awal');
});

test('a room on the plan can be the start or the destination', async ({ page }) => {
  await page.goto('/id/map');
  const plan = page.getByRole('group', { name: 'Denah Lantai 1' });

  await plan.getByRole('button', { name: /^K1A/ }).click();
  await page.getByRole('button', { name: 'Mulai dari sini' }).click();
  await plan.getByRole('button', { name: /^K1C/ }).click();
  await page.getByRole('button', { name: 'Ke sini' }).click();

  await expect(directions(page)).toContainText('melewati K1B');
});

test('the old navigation address leads to the map', async ({ page }) => {
  await page.goto('/id/navigation');
  await expect(page).toHaveURL(/\/id\/map$/);
});

test('a guard who signs in sees the request a student just sent', async ({ page }) => {
  const note = `demo ${Date.now()}`;
  await page.goto('/id/login');
  await page.getByRole('button', { name: /Dina Pratiwi/ }).click();
  await expect(page).toHaveURL(/\/id$/);
  await page.goto('/id/help');
  await page.locator('#zoneId').selectOption('k1b');
  await page.locator('#note').fill(note);
  await page.getByRole('button', { name: 'Kirim permintaan' }).click();
  await expect(page).toHaveURL(/\/id\/requests\/REQ-/);

  await page.goto('/id/login');
  await page.getByRole('button', { name: /Budi Santoso/ }).click();
  await expect(page).toHaveURL(/\/id\/guard$/);

  const card = page.locator('li').filter({ hasText: note });
  await expect(card).toContainText('Ruang K1B');
  await card.getByRole('link', { name: 'Lihat rute ke lokasi' }).click();
  await expect(page.getByLabel('Ke', { exact: true })).toHaveValue('k1b');
});
