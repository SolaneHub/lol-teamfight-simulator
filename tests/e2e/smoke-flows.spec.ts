import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const ROUTES = [
  { path: '#/', name: 'Draft & Workshop' },
  { path: '#/calculator', name: 'Damage Calculator' },
  { path: '#/helia', name: 'Helia Study Lab' },
  { path: '#/bloodletter', name: 'Bloodletter Study Lab' },
  { path: '#/armor-pen', name: 'Armor Pen Study Lab' },
  { path: '#/adc-first-item', name: 'ADC First Item Study Lab' },
];

test.describe('Pre-release Smoke Flows', () => {
  test('all 6 public routes render with zero console errors, pageerrors, or local 404s', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const local404s: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('response', (res) => {
      if (
        res.url().startsWith('http://localhost:4173') &&
        res.status() === 404
      ) {
        local404s.push(`${res.status()} ${res.url()}`);
      }
    });

    for (const route of ROUTES) {
      await page.goto(route.path);
      const main = page.locator('main');
      await expect(main, `${route.name} should render <main>`).toBeVisible();
      await expect(main).not.toBeEmpty();
    }

    expect(consoleErrors, 'Console errors').toEqual([]);
    expect(pageErrors, 'Page errors').toEqual([]);
    expect(local404s, 'Local 404 assets').toEqual([]);
  });

  test('main flow: Draft & Workshop -> Damage Calculator -> add combo action -> KPI updates', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('#/');
    await expect(page.locator('main')).toBeVisible();

    // Navigate to Damage Calculator
    await page.goto('#/calculator');
    await expect(page.locator('main')).toBeVisible();

    // Add a combo action (Basic Attack / Auto or Q/W/E/R button)
    const addActionBtn = page
      .getByRole('button', { name: /auto|basic attack|\+ aa|\bQ\b/i })
      .first();
    await expect(addActionBtn).toBeVisible();
    await addActionBtn.click();

    // Verify damage KPI is rendered and non-empty
    const mainText = await page.locator('main').innerText();
    expect(mainText).toMatch(/\d+/);
    expect(pageErrors).toEqual([]);
  });

  test('study lab interactive slider works without errors', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('#/armor-pen');
    await expect(page.locator('main')).toBeVisible();

    const slider = page.locator('input[type="range"]').first();
    await expect(slider).toBeVisible();
    await slider.fill('200');
    await slider.dispatchEvent('input');

    await expect(slider).toHaveValue('200');
    expect(pageErrors).toEqual([]);
  });

  test('mobile navigation popover opens and navigates on mobile viewport', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'chromium-mobile',
      'Mobile-only popover navigation check',
    );

    await page.goto('#/');
    const menuToggle = page.locator('button[popovertarget="site-menu"]');
    await expect(menuToggle).toBeVisible();
    await menuToggle.click();

    const menu = page.locator('#site-menu');
    await expect(menu).toBeVisible();

    const heliaLink = page.getByTestId('nav-helia');
    await expect(heliaLink).toBeVisible();
    await heliaLink.click();

    await expect(page).toHaveURL(/#\/helia/);
  });

  test('production dist contains manifest.webmanifest and service worker', async () => {
    const distDir = path.resolve(process.cwd(), 'dist');
    expect(fs.existsSync(path.join(distDir, 'manifest.webmanifest'))).toBe(
      true,
    );
    const hasSw =
      fs.existsSync(path.join(distDir, 'sw.js')) ||
      fs.existsSync(path.join(distDir, 'registerSW.js'));
    expect(hasSw).toBe(true);
  });
});
