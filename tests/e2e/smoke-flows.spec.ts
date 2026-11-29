import fs from 'node:fs'
import path from 'node:path'
import { expect, test as it } from '@playwright/test'

const ROUTES = [
  { path: '#/', name: 'Draft & Workshop' },
  { path: '#/calculator', name: 'Damage Calculator' },
  { path: '#/helia', name: 'Helia Study Lab' },
  { path: '#/bloodletter', name: 'Bloodletter Study Lab' },
  { path: '#/armor-pen', name: 'Armor Pen Study Lab' },
  { path: '#/adc-first-item', name: 'ADC First Item Study Lab' },
]

const AATROX_RE = /Aatrox/iu
const ADD_ACTION_BTN_RE = /Add Action to Sequence/iu
const ACTION_SEQUENCE_ONE_RE = /Action Sequence\s*\(1\)/iu
const DIGITS_RE = /\d+/u
const HELIA_HASH_RE = /#\/helia/u

it.describe('Pre-release Smoke Flows', () => {
  it('all 6 public routes render with zero console errors, pageerrors, or local 404s', async ({
    page,
  }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    const local404s: string[] = []

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })
    page.on('pageerror', (err) => {
      pageErrors.push(err.message)
    })
    page.on('response', (res) => {
      if (res.url().startsWith('http://localhost:4173') && res.status() === 404) {
        local404s.push(`${res.status()} ${res.url()}`)
      }
    })

    for (const route of ROUTES) {
      await page.goto(route.path)
      const main = page.locator('main')
      await expect(main, `${route.name} should render <main>`).toBeVisible()
      await expect(main).not.toBeEmpty()
    }

    expect(consoleErrors, 'Console errors').toEqual([])
    expect(pageErrors, 'Page errors').toEqual([])
    expect(local404s, 'Local 404 assets').toEqual([])
  })

  it('main flow: Draft & Workshop -> Damage Calculator -> add combo action -> KPI updates', async ({
    page,
  }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await page.goto('#/')
    await expect(page.locator('main')).toBeVisible()

    // Select a champion in Draft & Workshop
    const championBtn = page.getByRole('button', { name: AATROX_RE }).first()
    await expect(championBtn).toBeVisible()
    await championBtn.click()

    // Navigate to Damage Calculator
    await page.goto('#/calculator')
    await expect(page.locator('main')).toBeVisible()

    // Add a combo action to the sequence
    const addActionBtn = page.getByRole('button', {
      name: ADD_ACTION_BTN_RE,
    })
    await expect(addActionBtn).toBeVisible()
    await addActionBtn.click()

    // Verify damage KPI and Action Sequence (1) are rendered before reload
    await expect(page.locator('main')).toContainText(ACTION_SEQUENCE_ONE_RE)
    const mainText = await page.locator('main').textContent()
    expect(mainText).toMatch(DIGITS_RE)

    // Reload and verify localStorage persistence and clean render
    await page.reload()
    await expect(page.locator('main')).toBeVisible()
    const storageLength = await page.evaluate(() => globalThis.localStorage.length)
    expect(storageLength).toBeGreaterThan(0)

    expect(pageErrors).toEqual([])
  })

  it('study lab interactive slider works without errors', async ({ page }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await page.goto('#/armor-pen')
    await expect(page.locator('main')).toBeVisible()

    const slider = page.locator('input[type="range"]').first()
    await expect(slider).toBeVisible()
    const initialText = await page.locator('main').textContent()

    await slider.fill('320')
    await slider.dispatchEvent('input')

    await expect(slider).toHaveValue('320')
    const updatedText = await page.locator('main').textContent()
    expect(updatedText).not.toBe(initialText)
    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  it('mobile navigation popover opens and navigates on mobile viewport', async ({
    page,
  }, testInfo) => {
    it.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile-only popover navigation check')

    await page.goto('#/')
    const menuToggle = page.locator('button[popovertarget="site-menu"]')
    await expect(menuToggle).toBeVisible()
    await menuToggle.click()

    const menu = page.locator('#site-menu')
    await expect(menu).toBeVisible()

    const heliaLink = page.getByTestId('nav-helia')
    await expect(heliaLink).toBeVisible()
    await heliaLink.click()

    await expect(page).toHaveURL(HELIA_HASH_RE)
  })

  it('production dist contains valid manifest.webmanifest and service worker', async ({
    page,
    request,
  }) => {
    const distDir = path.resolve(process.cwd(), 'dist')
    const manifestPath = path.join(distDir, 'manifest.webmanifest')
    expect(fs.existsSync(manifestPath)).toBe(true)
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
    expect(manifest.name).toBeTruthy()

    const hasSw =
      fs.existsSync(path.join(distDir, 'sw.js')) ||
      fs.existsSync(path.join(distDir, 'registerSW.js'))
    expect(hasSw).toBe(true)

    const manifestRes = await request.get('manifest.webmanifest')
    expect(manifestRes.status()).toBe(200)

    await page.goto('#/')
    const hasServiceWorkerApi = await page.evaluate(() => 'serviceWorker' in navigator)
    expect(hasServiceWorkerApi).toBe(true)
  })
})
