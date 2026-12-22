import { expect, test, type Page } from '@playwright/test'
import { createGame } from '../src/game'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const step = (page: Page, ms: number) => page.clock.fastForward(ms)

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-05-10T01:00:00Z') })
  await page.goto('/')
  await expect(button(page, 'Play a friend')).toBeVisible()
  await page.clock.pauseAt(new Date('2026-05-10T01:01:00Z'))
})

async function practice(page: Page) {
  await page.getByRole('button', { name: /Practice/ }).click()
  await step(page, 2200)
}
const fighter = (page: Page, i: number) => page.locator('.auction-fighters button').nth(i)
async function bid(page: Page, i: number, amount: string) {
  await fighter(page, i).click()
  await page.getByLabel('Bid amount').fill(amount)
  await button(page, 'Place bid').click()
}

test('320px · choose either card, enter a bid, counter, finish and rematch', async ({ page }) => {
  await practice(page)
  await expect(page.locator('.auction-move strong')).toHaveCount(2)
  await expect(button(page, 'Place bid')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.stat')).toHaveCount(0)
  await expect(page.getByLabel('Bid amount')).toHaveValue('')
  await bid(page, 1, '13')
  await step(page, 2200)
  await expect(page.locator('.auction-notice')).toContainText('Outbid')
  await expect(fighter(page, 1)).toContainText('13')
  await bid(page, 1, '48')
  await step(page, 14000)
  await expect(page.locator('.flip')).toContainText('You paid 48')
  await expect(page.locator('.stat')).toHaveCount(5)
  await step(page, 2500)
  await expect(page.locator('.locked')).toHaveCount(1)
  await expect(page.locator('.stat')).toHaveCount(0)
  await bid(page, 0, '45')
  await step(page, 18500)
  await expect(page.locator('.auction-round')).toContainText('3 / 3')
  await fighter(page, 1).click()
  await page.getByLabel('Bid amount').fill('8')
  await expect(button(page, 'Place bid')).toBeDisabled()
  await bid(page, 1, '7')
  await step(page, 18500)
  await button(page, 'Start battle').click()
  await expect(page.locator('.fight-clock')).toHaveText('60')
  await expect(button(page, 'Punch')).toBeDisabled()
  await expect(page.locator('.fight-world canvas').first()).toBeVisible({ timeout: 12000 })
  await step(page, 3050)
  await expect(button(page, 'Punch')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.fight-skills button')).toHaveCount(3)
  await button(page, 'Punch').click()
  await step(page, 550)
  await expect(page.locator('.fight-score b').first()).toHaveText(/^[1-9]\d*$/)
  const first = await page.locator('.fight-player strong').first().textContent()
  await button(page, 'Tag').click()
  await expect(page.locator('.fight-player strong').first()).not.toHaveText(first!)
  await step(page, 60000)
  await expect(page.locator('.versus-row')).toHaveCount(1)
  await expect(page.locator('.versus-row small').first()).toHaveText('Paid 45')
  await expect(page.locator('.score-label span').first()).toContainText('1 hit')
  await page.getByText('Score breakdown').click()
  await expect(page.locator('.details-row')).toHaveCount(3)
  await button(page, 'Share result').click()
  await expect(page.locator('#score')).toHaveValue(/computer.*damage/)
  await page.keyboard.press('Escape')
  await button(page, 'Rematch').click()
  await expect(page.locator('.wallets b')).toHaveText(['100', '100'])
  await button(page, 'Leave match').click()
  await button(page, 'Leave').click()
  await button(page, 'History').click()
  await expect(page.locator('.option')).toHaveCount(1)
  await button(page, 'Clear history').click()
  await expect(page.locator('.option')).toHaveCount(0)
})

test('Duel keeps an outbid wallet intact and supplies a weaker stand-in', async ({ page }) => {
  await button(page, 'Switch mode').click()
  await page.getByRole('button', { name: /Duel/ }).click()
  await practice(page)
  await bid(page, 0, '19')
  await step(page, 2200)
  await expect(page.locator('.auction-notice')).toContainText('Outbid')
  await step(page, 14100)
  await expect(page.locator('.flip')).toContainText('Outbid')
  await expect(page.locator('.wallets b').first()).toHaveText('100')
  await step(page, 13000)
  await expect(page.locator('.fight-head')).toContainText('Stand-in')
  await expect(button(page, 'Tag')).toHaveCount(0)
  await step(page, 60000)
  await expect(page.locator('.versus-row small').first()).toHaveText('Stand-in')
  await button(page, 'Rematch').click()
  await step(page, 27000)
  await expect(page.getByText('Walkover')).toBeVisible()
})

test('Keyboard card preview, portrait import, reset and viewport widths', async ({ page }) => {
  await button(page, 'Luffy').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Luffy')).toBeFocused()
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [740, 360],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await button(page, 'Deck').click()
  await page.locator('input[type=file]').setInputFiles('public/art/12.webp')
  await expect(page.getByRole('status')).toContainText('1 custom')
  await expect(button(page, '12')).toBeVisible()
  await button(page, 'Reset').click()
  await expect(button(page, 'Luffy')).toBeVisible()
})

test('a practice match can finish in the background', async ({ page }) => {
  await practice(page)
  await bid(page, 0, '33')
  await step(page, 130000)
  await expect(page.locator('.finish')).toBeVisible()
})

test('Training lets guests choose a fighter, switch forms and inspect all three moves', async ({
  page,
}) => {
  await page.getByRole('button', { name: /Training/ }).click()
  const grid = page.locator('.spar-grid')
  await expect(grid.getByRole('button')).toHaveCount(16)
  await page.locator('.spar-pair button').last().click()
  await grid.getByRole('button', { name: 'Eren' }).click()
  await page.locator('.spar-pair button').first().click()
  await grid.getByRole('button', { name: 'Naruto' }).click()
  const names = ['Sage Mode', 'Nine Tails', 'Shadow Clones']
  await expect(page.locator('.spar-moves strong')).toHaveText(names)
  await page
    .locator('.spar')
    .getByRole('button', { name: /Fight now/ })
    .click()
  await expect(page.locator('.fight-player strong')).toHaveText(['Naruto', 'Eren'])
  await expect(page.locator('.fight-skills button span')).toHaveText(names)
  await step(page, 3050)
  await button(page, 'Shadow Clones').click()
  await step(page, 1200)
  await expect(page.locator('.fight-buffs span').first()).toContainText('3 hit')
  await page.keyboard.press('1')
  await expect(page.locator('.fight-buffs').first()).toContainText('Sage Mode')
  await step(page, 700)
  await button(page, 'Nine Tails').click()
  await expect(page.locator('.fight-buffs').first()).toContainText('Nine Tails')
  await expect(button(page, 'Sage Mode')).toBeDisabled()
  await button(page, 'Move list').click()
  await expect(page.getByRole('dialog')).toContainText('Shadow Clones')
  await button(page, 'Back to fight').click()
  await step(page, 60000)
  await expect(page.locator('.versus-row small')).toHaveText(['Training', 'Training'])
  await expect(page.locator('.rating-change')).toHaveCount(0)
})
test('Each portrait opens a sourced profile and compares two base editions', async ({ page }) => {
  await button(page, 'Deck').click()
  const tiles = page.locator('.collection .tile')
  await expect(tiles).toHaveCount(16)
  for (const tile of await tiles.all()) {
    expect(await tile.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(
      100,
    )
    await tile.click()
    await expect(page.locator('.guide-stat')).toHaveCount(5)
    await expect(page.getByRole('link', { name: 'Source' })).toHaveAttribute('href', /^https:\/\//)
    await expect(page.locator('.skill')).toContainText('+3 when')
    await expect(page.locator('dialog')).toBeVisible()
    expect(await page.locator('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await page.keyboard.press('Escape')
  }
  await button(page, 'Luffy').click()
  await button(page, 'Compare').click()
  await expect(page.locator('.guide-score')).toContainText('Luffy wins')
  await page.getByRole('combobox').selectOption({ label: 'Saitama' })
  await expect(page.locator('.guide-score')).toContainText('Saitama wins')
  await button(page, 'Profile').click()
  await expect(page.locator('.skill')).toContainText('Bajrang Gun')
})

test('Computer opens first · suggestion picks that fighter, manual editing still works', async ({
  page,
}) => {
  await practice(page)
  await step(page, 3100)
  const leader = page.locator('.auction-fighters button').filter({ has: page.locator('.ahead') })
  const price = Number(await leader.locator('.ahead b').innerText())
  const totals = page.locator('.bid-suggestions button')
  await expect(totals).toHaveText([2, 4, 7, 12].map((n) => String(price + n)))
  await expect(totals.last()).toBeInViewport({ ratio: 1 })
  await totals.first().click()
  await expect(leader).toHaveAttribute('aria-pressed', 'true')
  const field = page.getByLabel('Bid amount')
  await expect(field).toHaveValue(String(price + 2))
  await field.fill(String(price + 1))
  await button(page, 'Place bid').click()
  await expect(totals).toHaveCount(0)
  await expect(page.locator('.auction-notice')).toContainText('You lead')
  await field.fill('49')
  await step(page, 2200)
  await expect(field).toHaveValue('49')
  await expect(totals).toHaveCount(4)
})

// Keep simulated waiting tickets separate from the live two-browser queue.
async function waitingQueue(page: Page) {
  const cancellations: string[] = []
  await page.route('**/api/room', async (route) => {
    const data = route.request().postDataJSON()
    if (data.op !== 'find' && data.op !== 'cancel') return route.continue()
    if (data.op === 'cancel') cancellations.push(data.token)
    await route.fulfill({ json: { search: data.op === 'cancel' ? 'cancelled' : 'waiting' } })
  })
  return cancellations
}

test('Quick Play waits 10 seconds then offers an unranked match in the chosen mode', async ({ page }) => {
  const cancelled = await waitingQueue(page)
  await button(page, 'Switch mode').click()
  await page.getByRole('button', { name: /Duel/ }).click()
  await button(page, 'Quick Play').click()
  await step(page, 9999)
  await expect(button(page, 'Play computer')).toHaveCount(0)
  await step(page, 1)
  await expect(button(page, 'Play computer')).toBeVisible()
  await expect(button(page, 'Quit')).toBeInViewport({ ratio: 1 })
  expect(cancelled).toHaveLength(0)
  await button(page, 'Play computer').click()
  await expect(page.locator('.wallets')).toContainText('Computer')
  await expect(page.locator('.arena-top')).toContainText('Duel')
  await expect(page.locator('.rivalry-mode')).toHaveCount(0)
  expect(cancelled).toHaveLength(1)
})

test('Quick Play can keep searching or quit without starting practice', async ({ page }) => {
  const cancelled = await waitingQueue(page)
  await button(page, 'Quick Play').click()
  await step(page, 10000)
  await button(page, 'Keep searching').click()
  await step(page, 20000)
  await expect(button(page, 'Play computer')).toHaveCount(0)
  expect(cancelled).toHaveLength(0)
  await button(page, 'Cancel search').click()
  await button(page, 'Quick Play').click()
  await step(page, 10000)
  await button(page, 'Quit').click()
  await expect(button(page, 'Quick Play')).toBeVisible()
  await expect(page.locator('.arena')).toHaveCount(0)
  expect(new Set(cancelled).size).toBe(2)
})

test('Practice waits for cancellation and honours an already-confirmed human pairing', async ({ page }) => {
  let attempts = 0
  const now = Date.now()
  const live = {
    game: createGame('squad', now, 10, 16, 0, true),
    mode: 'squad',
    code: 'ABCDEF',
    version: 1,
    turn: 0,
    quick: true,
    now,
  }
  await page.route('**/api/room', async (route) => {
    const { op } = route.request().postDataJSON()
    if (op === 'find') return route.fulfill({ json: { search: 'waiting' } })
    if (op === 'cancel' && ++attempts === 1) return route.abort()
    if (op === 'cancel' || op === 'sync') return route.fulfill({ json: live })
    return route.continue()
  })
  await button(page, 'Quick Play').click()
  await step(page, 10000)
  await button(page, 'Play computer').click()
  await expect(button(page, 'Retry')).toBeVisible()
  await expect(page.locator('.arena')).toHaveCount(0)
  await button(page, 'Retry').click()
  await expect(page.locator('.rivalry-mode')).toHaveText('Ranked')
  await expect(page.locator('.wallets')).toContainText('Rival')
  expect(attempts).toBe(2)
})

test('Training respects held attacks, buffered kicks, and releases before the bot takes over', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.getByRole('button', { name: /Training/ }).click()
  await page
    .locator('.spar')
    .getByRole('button', { name: /Fight now/ })
    .click()
  await expect(page.locator('.fight-world canvas').first()).toBeVisible({ timeout: 12000 })
  await step(page, 3100)
  const punch = button(page, 'Punch')
  const box = (await punch.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await step(page, 505)
  await expect(punch).toHaveClass(/used/)
  await page.mouse.up()
  await step(page, 220)
  await expect(page.locator('.fight-buffs span').first()).toContainText('2 hits')
  await page.keyboard.press('k')
  await step(page, 65)
  await expect(button(page, 'Kick')).toContainText('Next')
  await step(page, 250)
  await expect(button(page, 'Kick')).toHaveClass(/used/)
  await step(page, 10500)
  await expect(punch).not.toHaveClass(/used/)
  await expect(page.locator('.fight-score b').last()).not.toHaveText('0')
  await page.keyboard.down('j')
  await step(page, 500)
  await page.keyboard.up('j')
  await step(page, 1500)
  await expect(punch).not.toHaveClass(/used/)
  expect(errors).toEqual([])
})
