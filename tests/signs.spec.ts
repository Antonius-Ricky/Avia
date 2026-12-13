import { expect as baseExpect, test, type Page } from '@playwright/test';

/**
 * The sign reader page, with Chromium's fake camera and a stubbed reading
 * server: what is checked here is what the user sees and hears, not the OCR.
 */
// Starting the fake camera can take a while on a busy machine.
const expect = baseExpect.configure({ timeout: 15_000 });

test.use({
  permissions: ['camera'],
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

const item = (label: string, direction: string | null) => ({
  label,
  kind: 'room',
  direction,
  unsure: false,
});

const SIGN = { items: [item('K1A', 'left'), item('K1B', 'right')] };
const READ_OUT = 'K1A, ke kiri. K1B, ke kanan.';

async function answerWith(page: Page, status: number, body: object) {
  await page.route('**/api/read-sign', (route) => route.fulfill({ status, json: body }));
}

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
const result = (page: Page) => page.getByTestId('sign-result');

test.beforeEach(async ({ page }) => useVoices(page, ['en-US', 'id-ID']));

test('reads the sign aloud from the live camera, without any tap', async ({ page }) => {
  await answerWith(page, 200, SIGN);
  await page.goto('/id/signs');

  await expect(result(page)).toHaveText(READ_OUT);
  await expect.poll(() => spoken(page)).toContain('id-ID: K 1 A, ke kiri. K 1 B, ke kanan.');
});

test('keeps reading but does not repeat the same sign', async ({ page }) => {
  let frames = 0;
  await page.route('**/api/read-sign', (route) => {
    frames += 1;
    return route.fulfill({ json: SIGN });
  });
  await page.goto('/id/signs');

  await expect.poll(() => frames).toBeGreaterThan(4);
  expect((await spoken(page)).filter((line) => line.includes('ke kiri'))).toHaveLength(1);
});

test('tapping the camera pauses and resumes', async ({ page }) => {
  await answerWith(page, 200, SIGN);
  await page.goto('/id/signs');
  await expect(result(page)).toHaveText(READ_OUT);

  // The first touch only turns the sound on.
  await page.getByRole('button', { name: 'Ketuk untuk suara' }).click();
  await page.getByRole('button', { name: 'Jeda' }).click();
  await expect(result(page)).toHaveText('Dijeda.');
  await page.getByRole('button', { name: 'Lanjutkan' }).click();
  await expect(result(page)).toHaveText(READ_OUT);
});

test('says so when the reading server is down', async ({ page }) => {
  await answerWith(page, 503, { error: 'reader_unavailable' });
  await page.goto('/id/signs');

  await expect(result(page)).toContainText('tidak dapat dihubungi');
});

test('reads a chosen photo', async ({ page }) => {
  await answerWith(page, 200, SIGN);
  await page.goto('/id/signs');

  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Baca dari foto' }).click();
  await (await chooser).setFiles('public/icons/icon-192.png');

  await expect(result(page)).toHaveText(READ_OUT);
});

test('does not read Indonesian with an English voice', async ({ page }) => {
  await useVoices(page, ['en-US']);
  await answerWith(page, 200, SIGN);
  await page.goto('/id/signs');

  await expect(result(page)).toHaveText(READ_OUT);
  await expect(page.getByText('tidak punya suara Bahasa Indonesia')).toBeVisible();
  expect(await spoken(page)).toEqual([]);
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
