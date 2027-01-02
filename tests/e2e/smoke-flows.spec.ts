import fs from 'node:fs'
import path from 'node:path'
import { expect, test as it, type Page } from '@playwright/test'

const ROUTES = [
  { path: '#/', name: 'Draft & Workshop' },
  { path: '#/calculator', name: 'Damage Calculator' },
  { path: '#/helia', name: 'Helia Study Lab' },
  { path: '#/bloodletter', name: 'Bloodletter Study Lab' },
  { path: '#/armor-pen', name: 'Armor Pen Study Lab' },
  { path: '#/adc-first-item', name: 'ADC First Item Study Lab' },
  { path: '#/seraphine', name: 'Seraphine Study Lab' },
]

const AATROX_RE = /Aatrox/iu
const AHRI_RE = /Ahri/iu
const RED_TEAM_TOP_RE = /Red Team\s*Top/iu
const BLUE_TEAM_TOP_RE = /Blue Team\s*Top/iu
const ADD_ACTION_BTN_RE = /Add Action to Sequence/iu
const ACTION_SEQUENCE_ONE_RE = /Action Sequence\s*\(1\)/iu
const DIGITS_RE = /\d+/u
const HELIA_HASH_RE = /#\/helia/u
const DDRAGON_PATCH_PATH_RE = /^ddragon\/\d+\.\d+\.\d+\//u
const SPELL_FORMULAS_RE = /spellFormulas.*\.json/iu
const INFINITY_EDGE_RE = /Infinity Edge/iu
const BLACK_CLEAVER_RE = /Black Cleaver/iu
const SLOT_ONE_RE = /Slot 1/iu
const CONFIGURE_RUNE_BTN_RE = /Configure Rune Page/iu
const RUNE_DIALOG_RE = /Rune Page Customizer/iu
const PRIMARY_PRECISION_RE = /Primary path:\s*Precision/iu
const CONQUEROR_RE = /Conqueror/iu
const PRECISION_RE = /Precision/iu
const CONFIRM_BTN_RE = /^Confirm$/iu
const PRESET_5V5_RE = /5v5 Teamfight/iu
const COMBAT_LOG_TAB_RE = /Combat Log\s*\(\d+\)/iu
const COMBAT_LOG_NONZERO_RE = /Combat Log\s*\([1-9]\d*\)/iu
const ACTION_SEQUENCE_TWO_RE = /Action Sequence\s*\(2\)/iu
const DPS_VALUE_RE = /DPS:\s*🔥\s*(\d+(?:\.\d+)?)/iu
const BASIC_ATTACK_BTN_RE = /\bAA\b/u
const SPELL_Q_BTN_RE = /Spell Q/iu
const SELECT_ALL_TARGETS_RE = /Select All \(AOE\)/iu
const COMBAT_LOG_EMPTY_RE = /No combat events recorded/iu
const BLUE_SQUAD_DPS_RE = /Blue Squad[\s\S]*?DPS:\s*🔥\s*([1-9]\d*(?:\.\d+)?|0\.[1-9]\d*)/iu
const ATTACK_SPEED_SHARD_RE = /Offensive Shard:\s*Attack Speed/iu
const CHANGE_CHAMPION_BTN_RE = /Change Champion/iu
const NO_ACTIVE_BUFFS_RE = /No active buffs/iu
const BLUE_BARON_SUMMARY_RE = /Blue:\s*Baron/iu
const NO_CHAMPIONS_FOUND_RE = /No champions found/iu
const RETRY_BTN_RE = /^Retry$/iu
const DDRAGON_CHAMPION_JSON_RE = /ddragon.*champion.*\.json/iu
const DDRAGON_ITEM_JSON_RE = /ddragon.*item\.json/iu
const ROOT_HASH_RE = /#\/$/u
const LOADING_CHAMPIONS_TEXT = 'Loading champion images...'

async function waitForChampionGrid(page: Page): Promise<void> {
  await expect(page.getByText(LOADING_CHAMPIONS_TEXT)).toBeHidden()
}

function loadChampionBaseAS(championId: string): number {
  const latestPath = path.resolve(process.cwd(), 'public/ddragon/latest.json')
  const { patch } = JSON.parse(fs.readFileSync(latestPath, 'utf8')) as { patch: string }
  const championsPath = path.resolve(process.cwd(), `public/ddragon/${patch}/championFull.json`)
  const champions = JSON.parse(fs.readFileSync(championsPath, 'utf8')) as {
    data: Record<string, { stats: { attackspeed: number } }>
  }
  const champ = champions.data[championId]
  if (!champ) {
    throw new Error(`${championId} missing from active DDragon snapshot ${patch}`)
  }
  return champ.stats.attackspeed
}

it.describe('Pre-release Smoke Flows', () => {
  it('DDragon error state shows Retry alert without empty state and recovers on Retry', async ({
    page,
  }) => {
    await page.route(DDRAGON_CHAMPION_JSON_RE, async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Internal Server Error' }),
      })
    })

    await page.goto('#/')
    await expect(page.locator('main')).toBeVisible()

    const alert = page.getByRole('alert')
    await expect(alert).toBeVisible()
    const retryBtn = alert.getByRole('button', { name: RETRY_BTN_RE })
    await expect(retryBtn).toBeVisible()
    await expect(page.locator('main')).not.toContainText(NO_CHAMPIONS_FOUND_RE)

    await page.unroute(DDRAGON_CHAMPION_JSON_RE)
    await retryBtn.click()

    await waitForChampionGrid(page)
    await expect(alert).toBeHidden()
    await expect(page.getByRole('button', { name: AATROX_RE }).first()).toBeVisible()
  })

  it('DDragon error banner renders globally on #/helia and recovers on Retry', async ({ page }) => {
    await page.route(DDRAGON_CHAMPION_JSON_RE, async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Internal Server Error' }),
      })
    })

    await page.goto('#/helia')
    await expect(page.locator('main')).toBeVisible()

    const banner = page.getByTestId('global-ddragon-error')
    await expect(banner).toBeVisible()
    await expect(banner).toHaveAttribute('role', 'alert')

    const retryBtn = banner.getByRole('button', { name: RETRY_BTN_RE })
    await expect(retryBtn).toBeVisible()

    await page.unroute(DDRAGON_CHAMPION_JSON_RE)
    await retryBtn.click()

    await expect(banner).toBeHidden()
    await expect(page.locator('main')).not.toBeEmpty()
    await expect(page.locator('input[type="range"]').first()).toBeVisible()
  })

  it('all 7 public routes render with zero console errors, pageerrors, or local 404s', async ({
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
    await waitForChampionGrid(page)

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
    const draftPersisted = await page.evaluate(() =>
      globalThis.localStorage.getItem('lol_teamfight_sim_draft'),
    )
    expect(draftPersisted).toContain('"schemaVersion":1')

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

  it('seraphine study lab renders and interactive slider works without errors', async ({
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
    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('response', (res) => {
      if (res.url().startsWith('http://localhost:4173') && res.status() === 404) {
        local404s.push(`${res.status()} ${res.url()}`)
      }
    })

    await page.goto('#/seraphine')
    await expect(page.locator('main')).toBeVisible()

    const slider = page.locator('input[type="range"]').first()
    await expect(slider).toBeVisible()
    const initialText = await page.locator('main').textContent()

    await slider.fill('150')
    await slider.dispatchEvent('input')

    await expect(slider).toHaveValue('150')
    const updatedText = await page.locator('main').textContent()
    expect(updatedText).not.toBe(initialText)
    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
    expect(local404s).toEqual([])
  })

  it('end-to-end flow: Draft (Blue & Red) -> Equip Item in Customizer -> Damage Calculator updates', async ({
    page,
  }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await page.goto('#/')
    await expect(page.locator('main')).toBeVisible()
    await waitForChampionGrid(page)

    // Select Blue champion (Aatrox) and equip Infinity Edge in Slot 1 on canonical route #/
    await page.getByRole('button', { name: AATROX_RE }).first().click()

    const slot1Btn = page.getByRole('button', { name: SLOT_ONE_RE }).first()
    await expect(slot1Btn).toBeVisible()
    await slot1Btn.click()

    const ieBtn = page.getByRole('button', { name: INFINITY_EDGE_RE }).first()
    await expect(ieBtn).toBeVisible()
    await ieBtn.click()

    // Navigate to Damage Calculator and add an action
    await page.goto('#/calculator')
    await expect(page.locator('main')).toBeVisible()

    const addActionBtn = page.getByRole('button', { name: ADD_ACTION_BTN_RE })
    await expect(addActionBtn).toBeVisible()
    await addActionBtn.click()
    await expect(page.locator('main')).toContainText(ACTION_SEQUENCE_ONE_RE)

    const damageWithIE = await page.locator('main').textContent()

    // Return to canonical workbench route #/, swap Slot 1 to Black Cleaver, and verify damage changes
    await page.goto('#/')
    await page.getByRole('button', { name: SLOT_ONE_RE }).first().click()
    const bcBtn = page.getByRole('button', { name: BLACK_CLEAVER_RE }).first()
    await expect(bcBtn).toBeVisible()
    await bcBtn.click()

    await page.goto('#/calculator')
    await expect(page.locator('main')).toContainText(ACTION_SEQUENCE_ONE_RE)
    const damageWithBC = await page.locator('main').textContent()

    expect(damageWithBC).not.toBe(damageWithIE)
    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  it('rune builder flow: select tree + keystone on #/, persist across reload, reflect in #/calculator', async ({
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
    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('response', (res) => {
      if (res.url().startsWith('http://localhost:4173') && res.status() === 404) {
        local404s.push(`${res.status()} ${res.url()}`)
      }
    })

    await page.goto('#/')
    await expect(page.locator('main')).toBeVisible()
    await waitForChampionGrid(page)

    // Select a Blue champion (Aatrox) on the canonical workbench route #/
    const championBtn = page.getByRole('button', { name: AATROX_RE }).first()
    await expect(championBtn).toBeVisible()
    await championBtn.click()

    // Assign a Red Top target (Ahri) so combat simulation computes real hits & DPS
    await page.getByRole('button', { name: RED_TEAM_TOP_RE }).click()
    const redChampBtn = page.getByRole('button', { name: AHRI_RE }).first()
    await expect(redChampBtn).toBeVisible()
    await redChampBtn.click()

    // Return focus to Blue Top (Aatrox) before configuring runes
    await page.getByRole('button', { name: BLUE_TEAM_TOP_RE }).click()

    // Open RuneBuilderModal via accessible button name
    const configureRunesBtn = page.getByRole('button', { name: CONFIGURE_RUNE_BTN_RE })
    await expect(configureRunesBtn).toBeVisible()
    await configureRunesBtn.click()

    const dialog = page.getByRole('dialog', { name: RUNE_DIALOG_RE })
    await expect(dialog).toBeVisible()

    // Select Primary path (Precision) and Keystone (Conqueror)
    const precisionBtn = dialog.getByRole('button', { name: PRIMARY_PRECISION_RE })
    await expect(precisionBtn).toBeVisible()
    await precisionBtn.click()
    await expect(precisionBtn).toHaveAttribute('aria-pressed', 'true')

    const conquerorBtn = dialog.getByRole('button', { name: CONQUEROR_RE })
    await expect(conquerorBtn).toBeVisible()
    await conquerorBtn.click()
    await expect(conquerorBtn).toHaveAttribute('aria-pressed', 'true')

    // Pick a secondary path so stat shards are rendered, then select Attack Speed shard
    const secondaryPathBtn = dialog.getByRole('button', { name: /Secondary path:/iu }).first()
    await expect(secondaryPathBtn).toBeVisible()
    await secondaryPathBtn.click()
    await expect(secondaryPathBtn).toHaveAttribute('aria-pressed', 'true')

    const asShardBtn = dialog.getByRole('button', { name: ATTACK_SPEED_SHARD_RE })
    await expect(asShardBtn).toBeVisible()
    await asShardBtn.click()
    await expect(asShardBtn).toHaveAttribute('aria-pressed', 'true')

    // Confirm and close modal
    await dialog.getByRole('button', { name: CONFIRM_BTN_RE }).click()
    await expect(dialog).toBeHidden()

    // Verify selected rune tree & keystone are shown in the workbench summary
    await expect(page.locator('main')).toContainText(CONQUEROR_RE)
    await expect(page.locator('main')).toContainText(PRECISION_RE)

    // Reload and verify UI + versioned localStorage persistence (schemaVersion: 1)
    await page.reload()
    await expect(page.locator('main')).toBeVisible()
    await expect(page.locator('main')).toContainText(CONQUEROR_RE)
    await expect(page.locator('main')).toContainText(PRECISION_RE)

    const persistedRaw = await page.evaluate(() =>
      globalThis.localStorage.getItem('lol_teamfight_sim_draft'),
    )
    expect(persistedRaw).not.toBeNull()
    const persisted = JSON.parse(persistedRaw ?? '{}') as {
      schemaVersion?: number
      data?: {
        blueDraft?: Array<{
          primaryPathId?: number | null
          primaryKeystoneId?: number | null
          shardOffensive?: string | null
        }>
      }
    }
    expect(persisted.schemaVersion).toBe(1)
    const blueTop = persisted.data?.blueDraft?.[0]
    expect(blueTop?.primaryPathId).toBe(8000)
    expect(blueTop?.primaryKeystoneId).toBe(8010)
    expect(blueTop?.shardOffensive).toBe('as')

    // Navigate to #/calculator and verify the rune/keystone configuration is reflected
    await page.goto('#/calculator')
    await expect(page.locator('main')).toBeVisible()
    await expect(page.locator('main')).toContainText(AATROX_RE)

    // Trigger an action so combat simulation evaluates the equipped keystone/shard
    const addActionBtn = page.getByRole('button', { name: ADD_ACTION_BTN_RE })
    await expect(addActionBtn).toBeVisible()
    await addActionBtn.click()
    await expect(page.locator('main')).toContainText(ACTION_SEQUENCE_ONE_RE)
    await expect(page.locator('main')).toContainText(COMBAT_LOG_NONZERO_RE)
    // Attack Speed shard (+10%) boosts Aatrox's Level 1 AS above base
    const aatroxBaseAS = loadChampionBaseAS('Aatrox')
    expect(aatroxBaseAS).toBeGreaterThan(0)
    const expectedBoostedAS = (aatroxBaseAS * 1.1).toFixed(2)
    const calcText = (await page.locator('main').textContent()) ?? ''
    expect(calcText).toMatch(new RegExp(`AS\\s*${expectedBoostedAS.replace('.', '\\.')}`, 'u'))

    expect(consoleErrors, 'Console errors').toEqual([])
    expect(pageErrors, 'Page errors').toEqual([])
    expect(local404s, 'Local 404 assets').toEqual([])
  })

  it('calculator teamfight simulation updates combat log and DPS KPIs with zero errors', async ({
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
    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('response', (res) => {
      if (res.url().startsWith('http://localhost:4173') && res.status() === 404) {
        local404s.push(`${res.status()} ${res.url()}`)
      }
    })

    // Assign Blue Top (Aatrox) and Red Top (Ahri) from #/ so combat simulation deals real damage
    await page.goto('#/')
    await expect(page.locator('main')).toBeVisible()
    await waitForChampionGrid(page)
    await page.getByRole('button', { name: AATROX_RE }).first().click()
    await page.getByRole('button', { name: RED_TEAM_TOP_RE }).click()
    await page.getByRole('button', { name: AHRI_RE }).first().click()

    await page.goto('#/calculator')
    await expect(page.locator('main')).toBeVisible()

    // Select 5v5 Teamfight preset via accessible button name
    const preset5v5Btn = page.getByRole('button', { name: PRESET_5V5_RE })
    await expect(preset5v5Btn).toBeVisible()
    await preset5v5Btn.click()
    await expect(preset5v5Btn).toHaveAttribute('aria-pressed', 'true')

    // Initially combat log is empty and DPS is 0.0
    const main = page.locator('main')
    await expect(main).toContainText(COMBAT_LOG_EMPTY_RE)
    await expect(main).toContainText(COMBAT_LOG_TAB_RE)
    const initialText = (await main.textContent()) ?? ''
    const initialDpsMatch = initialText.match(DPS_VALUE_RE)
    expect(Number(initialDpsMatch?.[1] ?? '0')).toBe(0)

    // Queue an AOE Q cast followed by an Auto-Attack (AA)
    const qBtn = page.getByRole('button', { name: SPELL_Q_BTN_RE })
    await expect(qBtn).toBeVisible()
    await qBtn.click()
    const selectAllTargetsBtn = page.getByRole('button', { name: SELECT_ALL_TARGETS_RE })
    if (await selectAllTargetsBtn.isVisible()) {
      await selectAllTargetsBtn.click()
    }
    const addActionBtn = page.getByRole('button', { name: ADD_ACTION_BTN_RE })
    await addActionBtn.click()
    await expect(main).toContainText(ACTION_SEQUENCE_ONE_RE)

    const aaBtn = page.getByRole('button', { name: BASIC_ATTACK_BTN_RE }).first()
    await expect(aaBtn).toBeVisible()
    await aaBtn.click()
    await addActionBtn.click()
    await expect(main).toContainText(ACTION_SEQUENCE_TWO_RE)

    // Verify Combat Log tab and DPS KPI updated with non-zero combat activity
    await expect(main).toContainText(COMBAT_LOG_NONZERO_RE)
    await expect(main).not.toContainText(COMBAT_LOG_EMPTY_RE)
    await expect(main).toContainText(BLUE_SQUAD_DPS_RE)

    expect(consoleErrors, 'Console errors').toEqual([])
    expect(pageErrors, 'Page errors').toEqual([])
    expect(local404s, 'Local 404 assets').toEqual([])
  })

  it('objective buffs panel: toggle Blue Baron, verify stats and persistence across reload, and reset', async ({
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
    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('response', (res) => {
      if (res.url().startsWith('http://localhost:4173') && res.status() === 404) {
        local404s.push(`${res.status()} ${res.url()}`)
      }
    })

    // Seed Blue Top (Aatrox) and Red Top (Ahri) from #/
    await page.goto('#/')
    await expect(page.locator('main')).toBeVisible()
    await waitForChampionGrid(page)
    await page.getByRole('button', { name: AATROX_RE }).first().click()
    await page.getByRole('button', { name: RED_TEAM_TOP_RE }).click()
    await page.getByRole('button', { name: AHRI_RE }).first().click()

    await page.goto('#/calculator')
    const main = page.locator('main')
    await expect(main).toBeVisible()

    // Add a basic attack so combat damage reflects Baron AD bonus
    const addActionBtn = page.getByRole('button', { name: ADD_ACTION_BTN_RE })
    await expect(addActionBtn).toBeVisible()
    await addActionBtn.click()
    await expect(main).toContainText(ACTION_SEQUENCE_ONE_RE)

    const panel = page.getByTestId('objective-buffs-panel')
    const summary = page.getByTestId('objective-buffs-summary')
    await expect(panel).toBeVisible()
    await expect(summary).toContainText(NO_ACTIVE_BUFFS_RE)

    const textBeforeBaron = (await main.textContent()) ?? ''

    // Open Objective Buffs panel and enable Baron for Blue team
    await panel.locator('summary').click()
    await expect(panel).toHaveAttribute('open', '')

    const blueBaronBtn = page.getByTestId('buff-blue-baron')
    await expect(blueBaronBtn).toBeVisible()
    await expect(blueBaronBtn).toHaveAttribute('aria-pressed', 'false')
    await blueBaronBtn.click()

    await expect(blueBaronBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(summary).toContainText(BLUE_BARON_SUMMARY_RE)

    const textWithBaron = (await main.textContent()) ?? ''
    expect(textWithBaron).not.toBe(textBeforeBaron)

    // Wait for debounced calculator persistence before reloading
    await expect
      .poll(() => page.evaluate(() => globalThis.localStorage.getItem('lol_sim_calculator') ?? ''))
      .toContain('"baron":true')

    // Reload and verify Baron buff state persists
    await page.reload()
    await expect(main).toBeVisible()
    await expect(page.getByTestId('objective-buffs-summary')).toContainText(BLUE_BARON_SUMMARY_RE)

    const panelAfterReload = page.getByTestId('objective-buffs-panel')
    await panelAfterReload.locator('summary').click()
    await expect(panelAfterReload).toHaveAttribute('open', '')
    const blueBaronAfterReload = page.getByTestId('buff-blue-baron')
    await expect(blueBaronAfterReload).toHaveAttribute('aria-pressed', 'true')

    // Reset Blue buffs and verify return to clean state
    const blueResetBtn = page.getByTestId('buff-blue-reset')
    await expect(blueResetBtn).toBeEnabled()
    await blueResetBtn.click()

    await expect(blueBaronAfterReload).toHaveAttribute('aria-pressed', 'false')
    await expect(blueResetBtn).toBeDisabled()
    await expect(page.getByTestId('objective-buffs-summary')).toContainText(NO_ACTIVE_BUFFS_RE)

    expect(consoleErrors, 'Console errors').toEqual([])
    expect(pageErrors, 'Page errors').toEqual([])
    expect(local404s, 'Local 404 assets').toEqual([])
  })

  it('workshop: changing champion clears equipped items and state without stale residues', async ({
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
    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('response', (res) => {
      if (res.url().startsWith('http://localhost:4173') && res.status() === 404) {
        local404s.push(`${res.status()} ${res.url()}`)
      }
    })

    await page.goto('#/')
    const main = page.locator('main')
    await expect(main).toBeVisible()
    await waitForChampionGrid(page)

    // Assign Aatrox and equip Infinity Edge in Slot 1
    await page.getByRole('button', { name: AATROX_RE }).first().click()
    const slot1Btn = page.getByRole('button', { name: SLOT_ONE_RE }).first()
    await expect(slot1Btn).toBeVisible()
    await slot1Btn.click()
    const ieBtn = page.getByRole('button', { name: INFINITY_EDGE_RE }).first()
    await expect(ieBtn).toBeVisible()
    await ieBtn.click()
    await expect(
      page.getByRole('button', { name: /Change Infinity Edge in Slot 1/iu }),
    ).toBeVisible()
    await expect(main).toContainText('+75')

    // Change champion (unassign slot) and pick Ahri
    const changeBtn = page.getByRole('button', { name: CHANGE_CHAMPION_BTN_RE })
    await expect(changeBtn).toBeVisible()
    await changeBtn.click()

    await waitForChampionGrid(page)
    await page.getByRole('button', { name: AHRI_RE }).first().click()

    // Workbench should now show Ahri with no stale Aatrox or Infinity Edge residue
    await expect(main.locator('h1')).toContainText(AHRI_RE)
    await expect(
      page.getByRole('button', { name: /Change Infinity Edge in Slot 1/iu }),
    ).toBeHidden()
    await expect(main).not.toContainText('+75')

    await expect
      .poll(() =>
        page.evaluate(() => globalThis.localStorage.getItem('lol_teamfight_sim_draft') ?? ''),
      )
      .toContain('"Ahri"')

    const persistedRaw = await page.evaluate(() =>
      globalThis.localStorage.getItem('lol_teamfight_sim_draft'),
    )
    expect(persistedRaw).not.toBeNull()
    const persisted = JSON.parse(persistedRaw ?? '{}') as {
      data?: {
        blueDraft?: Array<{
          championId?: string | null
          champion?: { id?: string } | null
          itemIds?: Array<unknown>
          items?: Array<unknown>
        }>
      }
    }
    const blueTop = persisted.data?.blueDraft?.[0]
    expect(blueTop?.championId ?? blueTop?.champion?.id).toBe('Ahri')
    expect((blueTop?.itemIds ?? blueTop?.items)?.every((item) => item === null)).toBe(true)

    expect(consoleErrors, 'Console errors').toEqual([])
    expect(pageErrors, 'Page errors').toEqual([])
    expect(local404s, 'Local 404 assets').toEqual([])
  })

  for (const labRoute of ['#/helia', '#/bloodletter', '#/adc-first-item']) {
    it(`interactive study lab ${labRoute} updates KPI on slider change without errors`, async ({
      page,
    }) => {
      const consoleErrors: string[] = []
      const pageErrors: string[] = []
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text())
        }
      })
      page.on('pageerror', (err) => pageErrors.push(err.message))

      await page.goto(labRoute)
      await expect(page.locator('main')).toBeVisible()

      const slider = page.locator('input[type="range"]').first()
      await expect(slider).toBeVisible()
      const initialText = await page.locator('main').textContent()

      const { min, max, value } = await slider.evaluate((el) => {
        const input = el as HTMLInputElement
        return {
          min: Number(input.min || 0),
          max: Number(input.max || 100),
          value: Number(input.value || 0),
        }
      })
      const nextVal = value === max ? String(min) : String(max)
      await slider.fill(nextVal)
      await slider.dispatchEvent('input')

      await expect(slider).toHaveValue(nextVal)
      const updatedText = await page.locator('main').textContent()
      expect(updatedText).not.toBe(initialText)
      expect(consoleErrors).toEqual([])
      expect(pageErrors).toEqual([])
    })
  }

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

    const local404s: string[] = []
    const spellFormulasRequests: string[] = []
    page.on('request', (req) => {
      if (SPELL_FORMULAS_RE.test(req.url())) {
        spellFormulasRequests.push(req.url())
      }
    })
    page.on('response', (res) => {
      if (res.url().startsWith('http://localhost:4173') && res.status() === 404) {
        local404s.push(`${res.status()} ${res.url()}`)
      }
    })

    await page.goto('#/')
    const hasServiceWorkerApi = await page.evaluate(() => 'serviceWorker' in navigator)
    expect(hasServiceWorkerApi).toBe(true)
    expect(local404s, 'Local 404s on initial load').toEqual([])
    expect(spellFormulasRequests, 'spellFormulas*.json requests on initial load').toEqual([])
  })

  it('PWA precache manifest stays under 5 MB and excludes cdragon/ddragon patch assets', () => {
    const distDir = path.resolve(process.cwd(), 'dist')
    const swPath = path.join(distDir, 'sw.js')
    expect(fs.existsSync(swPath)).toBe(true)

    const swContent = fs.readFileSync(swPath, 'utf-8')
    const urlMatches = [...swContent.matchAll(/url:"([^"]+)"/gu)].map((m) => m[1] ?? '')
    expect(urlMatches.length).toBeGreaterThan(0)

    const forbidden = urlMatches.filter(
      (u) => u.startsWith('cdragon/') || DDRAGON_PATCH_PATH_RE.test(u),
    )
    expect(forbidden, 'Forbidden precache entries').toEqual([])

    let totalBytes = 0
    for (const relUrl of urlMatches) {
      const filePath = path.join(distDir, relUrl)
      if (fs.existsSync(filePath)) {
        totalBytes += fs.statSync(filePath).size
      }
    }
    expect(totalBytes).toBeLessThan(5 * 1024 * 1024)
  })

  it('CalculatorView shows empty draft banner with clean localStorage and CTA navigates to /', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      globalThis.localStorage.clear()
    })

    await page.goto('#/calculator')
    await expect(page.locator('main')).toBeVisible()

    const emptyBanner = page.getByTestId('calculator-empty-draft')
    await expect(emptyBanner).toBeVisible()

    const ctaBtn = page.getByTestId('calculator-empty-draft-cta')
    await expect(ctaBtn).toBeVisible()
    await ctaBtn.click()

    await expect(page).toHaveURL(ROOT_HASH_RE)
    await expect(page.locator('main')).toBeVisible()
  })

  for (const study of [
    {
      route: '#/adc-first-item',
      emptyTestId: 'adc-first-item-empty',
      loadingTestId: 'adc-first-item-loading',
      viewTestId: 'adc-first-item-view',
    },
    {
      route: '#/armor-pen',
      emptyTestId: 'armor-pen-empty',
      loadingTestId: 'armor-pen-loading',
      viewTestId: 'armor-pen-view',
    },
  ]) {
    it(`${study.route} shows empty banner on empty item.json while keeping view interactive`, async ({
      page,
    }) => {
      await page.route(DDRAGON_ITEM_JSON_RE, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: {} }),
        })
      })

      await page.goto(study.route)
      await expect(page.getByTestId(study.emptyTestId)).toBeVisible()
      await expect(page.getByTestId(study.viewTestId)).toBeVisible()
      await expect(page.locator('input[type="range"]').first()).toBeVisible()
    })

    it(`${study.route} clears loading and empty banners after normal load`, async ({ page }) => {
      await page.goto(study.route)
      await expect(page.getByTestId(study.viewTestId)).toBeVisible()
      await expect(page.getByTestId(study.loadingTestId)).toBeHidden()
      await expect(page.getByTestId(study.emptyTestId)).toBeHidden()
    })
  }
})
