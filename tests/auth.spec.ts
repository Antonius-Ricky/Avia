import { expect, test } from '@playwright/test';

/**
 * Demo persona login: a click signs you in, the profile and navigation follow
 * the chosen role, and signing out returns you to the login screen.
 */

test('signing in as a wheelchair user shows their profile and needs', async ({ page }) => {
  await page.goto('/id/login');
  await page.getByRole('button', { name: /Dina Pratiwi/ }).click();

  await expect(page).toHaveURL(/\/id$/);
  await expect(page.getByRole('region', { name: 'Profil saya' })).toContainText('Dina Pratiwi');
  await expect(page.getByRole('region', { name: 'Profil saya' })).toContainText(
    'Pengguna kursi roda',
  );
});

test('navigation follows the signed-in role', async ({ page, isMobile }) => {
  // Below the lg breakpoint the sidebar is display:none and the drawer is
  // closed, so the nav links are not in the accessibility tree until the
  // drawer is opened.
  const signInAs = async (name: RegExp) => {
    await page.goto('/id/login');
    await page.getByRole('button', { name }).click();
    // Wait for the server action's redirect to land before doing anything
    // else, otherwise the sign-in POST can be cancelled mid-flight.
    // Guards land on their queue, everyone else on the home screen.
    await expect(page).toHaveURL(/\/id(\/guard)?$/);

    // Below the lg breakpoint the sidebar is display:none, so nav links are
    // not in the accessibility tree until the drawer is opened. Reload first:
    // the trigger needs JavaScript, and arriving via the redirect can put the
    // click ahead of hydration.
    if (isMobile) {
      await page.reload();
      await page.locator('button[aria-controls="mobile-nav"]').click();
      await expect(page.locator('#mobile-nav')).toBeVisible();
    }
  };

  const nav = page.getByRole('navigation', { name: 'Navigasi utama' });

  // A guard sees the queue but not the help-request or SOS screens.
  await signInAs(/Budi Santoso/);
  await expect(nav.getByRole('link', { name: 'Petugas' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'SOS' })).toHaveCount(0);

  // The building manager sees the dashboard instead.
  await signInAs(/Hendra Wijaya/);
  await expect(nav.getByRole('link', { name: 'Admin' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Minta Bantuan' })).toHaveCount(0);
});

test('signing out clears the session', async ({ page }) => {
  await page.goto('/id/login');
  await page.getByRole('button', { name: /Dina Pratiwi/ }).click();
  await expect(page).toHaveURL(/\/id$/);

  await page.getByRole('button', { name: 'Keluar' }).click();

  await expect(page).toHaveURL(/\/id\/login$/);
  await page.goto('/id');
  await expect(page.getByRole('link', { name: 'Masuk' }).first()).toBeVisible();
});

test('a temporary profile that has expired is flagged', async ({ page }) => {
  // Yoga Saputra's profile carries validUntil, so the landing page must say
  // whether it still applies rather than silently treating it as permanent.
  await page.goto('/id/login');
  await page.getByRole('button', { name: /Yoga Saputra/ }).click();

  const profile = page.getByRole('region', { name: 'Profil saya' });
  await expect(profile).toContainText('Yoga Saputra');
  await expect(profile).toContainText(/Disabilitas sementara|Profil sementara sudah berakhir/);
});
