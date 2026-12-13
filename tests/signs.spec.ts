import { expect, test, type Page } from '@playwright/test';

/**
 * The sign reader page, with Chromium's fake camera and a stubbed reading
 * server: what is checked here is what the user sees, not the OCR.
 */
test.use({
  permissions: ['camera'],
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

async function answerWith(page: Page, status: number, body: object) {
  await page.route('**/api/read-sign', (route) => route.fulfill({ status, json: body }));
}

async function openWithRoom(page: Page) {
  await page.goto('/id/signs');
  await expect(page.locator('video')).toBeVisible();
  await page.getByLabel('Ruang tujuan').selectOption('K1B');
}

const shutter = (page: Page) => page.getByRole('button', { name: 'Ambil foto' });

test('photographs the sign and shows the direction', async ({ page }) => {
  await answerWith(page, 200, { status: 'found', direction: 'right' });
  await openWithRoom(page);

  const upload = page.waitForRequest('**/api/read-sign');
  await shutter(page).click();

  expect((await upload).postDataBuffer()!.length).toBeGreaterThan(1000);
  await expect(page.getByTestId('sign-result')).toHaveText('K1B, ke kanan.');
});

test('gives no direction when the server is not sure', async ({ page }) => {
  await answerWith(page, 200, { status: 'unsure', direction: 'left' });
  await openWithRoom(page);
  await shutter(page).click();

  await expect(page.getByTestId('sign-result')).toContainText('Tidak yakin');
  await expect(page.getByTestId('sign-result')).not.toContainText('kiri');
});

test('says so when the reading server is down', async ({ page }) => {
  await answerWith(page, 503, { error: 'reader_unavailable' });
  await openWithRoom(page);
  await shutter(page).click();

  await expect(page.getByTestId('sign-result')).toContainText('tidak dapat dihubungi');
});

/** Replaces the device's voices, and records which one each utterance uses. */
async function useVoices(page: Page, langs: string[]) {
  await page.addInitScript((available) => {
    const spoken: string[] = [];
    Object.assign(window, {
      spoken,
      SpeechSynthesisUtterance: class {
        voice: { lang: string } | null = null;
        constructor(public text: string) {}
      },
    });
    window.speechSynthesis.getVoices = () =>
      available.map((lang) => ({ lang, localService: true }) as SpeechSynthesisVoice);
    window.speechSynthesis.speak = (utterance) => {
      spoken.push(`${utterance.voice?.lang}: ${utterance.text}`);
    };
  }, langs);
}

const spoken = (page: Page) => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken);

test('speaks Indonesian with an Indonesian voice', async ({ page }) => {
  await useVoices(page, ['en-US', 'id-ID']);
  await answerWith(page, 200, { status: 'found', direction: 'right' });
  await openWithRoom(page);
  await shutter(page).click();

  await expect.poll(() => spoken(page)).toContain('id-ID: K 1 B, ke kanan.');
});

test('does not read Indonesian with an English voice', async ({ page }) => {
  await useVoices(page, ['en-US']);
  await answerWith(page, 200, { status: 'found', direction: 'right' });
  await openWithRoom(page);
  await shutter(page).click();

  await expect(page.getByTestId('sign-result')).toHaveText('K1B, ke kanan.');
  await expect(page.getByText('tidak punya suara Bahasa Indonesia')).toBeVisible();
  expect(await spoken(page)).toEqual([]);
});

test('asks for a destination before sending anything', async ({ page }) => {
  let sent = false;
  await page.route('**/api/read-sign', (route) => {
    sent = true;
    return route.abort();
  });
  await page.goto('/id/signs');
  await expect(page.locator('video')).toBeVisible();
  await shutter(page).click();

  await expect(page.getByTestId('sign-result')).toHaveText('Pilih ruang tujuan dulu.');
  await expect(page.getByLabel('Ruang tujuan')).toBeFocused();
  expect(sent).toBe(false);
});

test('the camera button sits in the middle of the phone bar', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the bottom bar exists only below the lg breakpoint');
  await page.goto('/id');

  const link = page
    .getByRole('navigation', { name: 'Navigasi cepat' })
    .getByRole('link', { name: 'Baca' });
  const box = (await link.boundingBox())!;
  const middle = page.viewportSize()!.width / 2;
  expect(Math.abs(box.x + box.width / 2 - middle)).toBeLessThan(8);

  await link.click();
  await expect(page).toHaveURL(/\/id\/signs$/);
});
