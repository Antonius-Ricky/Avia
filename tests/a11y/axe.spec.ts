import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * Automated accessibility gate. CI fails on any violation.
 *
 * Automated checks catch roughly a third of real accessibility problems, so
 * these run alongside the manual TalkBack and NVDA passes recorded in Task 12.
 */
const routes = [
  '',
  '/help',
  '/sos',
  '/signs',
  '/map',
  '/map?from=ld-poliklinik&to=k3c',
  '/admin/zones',
  '/p/qr-l3-lift-barat',
  '/requests',
  '/navigation',
  '/facilities',
  '/report',
  '/profile',
  '/guard',
  '/admin',
  '/login',
] as const;
const locales = ['id', 'en'] as const;

for (const locale of locales) {
  for (const route of routes) {
    const path = `/${locale}${route}`;

    test(`no axe violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();

      // Print a readable summary before asserting, so a CI failure says which
      // rule broke and on which element.
      if (results.violations.length > 0) {
        console.error(
          results.violations
            .map(
              (violation) =>
                `${violation.id} (${violation.impact}): ${violation.help}\n  ${violation.nodes
                  .map((node) => node.target.join(' '))
                  .join('\n  ')}`,
            )
            .join('\n'),
        );
      }

      expect(results.violations).toEqual([]);
    });
  }
}

test('every page exposes exactly one h1 and a main landmark', async ({ page }) => {
  for (const locale of locales) {
    for (const route of routes) {
      await page.goto(`/${locale}${route}`);
      await expect(page.locator('main')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveCount(1);
    }
  }
});
