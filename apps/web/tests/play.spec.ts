import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const step = (page: Page, ms: number) => page.clock.fastForward(ms)

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-05-10T01:00:00Z') })
  await page.goto('/')
  await expect(button(page, 'Quick Play')).toBeVisible()
  await page.clock.pauseAt(new Date('2026-05-10T01:01:00Z'))
})

async function quick(page: Page) {
  await button(page, 'Quick Play').click()
  await expect(page.getByRole('dialog').getByRole('button', { name: /Computer offer/ })).toBeDisabled()
  await step(page, 5100)
  await button(page, 'Play computer now').click()
  await step(page, 2100)
}

test('320px · Squad, private stats, review, battle, history, rematch and leave', async ({ page }) => {
  await quick(page)
  const take = button(page, 'Take right free')
  await expect(take).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.stat')).toHaveCount(0)
  await take.click()
  await expect(page.getByText('Yours free')).toBeVisible()
  await expect(page.locator('.stat')).toHaveCount(5)
  await step(page, 2200)
  await expect(page.locator('.locked')).toHaveCount(1)
  await expect(page.locator('.stat')).toHaveCount(0)
  await step(page, 2450)
  if (await take.isVisible()) await take.click()
  await step(page, 2300)
  await expect(page.locator('.round')).toContainText('3 / 3')
  await button(page, 'Exact bid').click()
  await page.getByRole('slider').press('End')
  await button(page, 'Bid 100').click()
  await expect(page.getByText('You paid 100')).toBeVisible()
  await step(page, 2100)
  await expect(page.locator('.locked')).toHaveCount(3)
  await button(page, 'Start battle').click()
  await button(page, 'Skip battle').click()
  await expect(page.locator('.versus-row')).toHaveCount(3)
  await page.getByText('Score breakdown').click()
  await expect(page.locator('.stat')).toHaveCount(30)
  await button(page, 'Share result').click()
  await expect(page.locator('#score')).toHaveValue(/vs computer/)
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

test('Duel hides rival lock, settles after submission and handles inactivity', async ({ page }) => {
  await button(page, 'Switch mode').click()
  await page.getByRole('button', { name: /Duel/ }).click()
  await quick(page)
  await expect(button(page, 'Lock bid · 25')).toBeInViewport({ ratio: 1 })
  await step(page, 2600)
  await expect(page.locator('.round')).toContainText('Choose a card')
  await page.locator('.pair button').first().click()
  await page.getByRole('slider').press('Home')
  await button(page, 'Lock bid · 0').click()
  await expect(page.locator('.flip')).toContainText('You L 0')
  await step(page, 12500)
  await expect(page.locator('.versus-row')).toHaveCount(1)
  await button(page, 'Rematch').click()
  await step(page, 18000)
  await expect(page.getByText('Walkover')).toBeVisible()
})

test('Room errors, rotation, invitation and intentional join', async ({ page, context }) => {
  await page.getByRole('button', { name: /Join room/ }).click()
  for (const kind of ['Full', 'Expired']) {
    await button(page, kind).click()
    await expect(page.getByRole('alert')).toContainText(kind.toLowerCase())
    await button(page, 'Try another code').click()
  }
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Create room/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Create room' }).click()
  const token = () => page.evaluate(() => JSON.parse(localStorage.getItem('zz:practice-room')!).token)
  await expect(button(page, 'Rotate')).toBeVisible()
  const oldToken = await token()
  await button(page, 'Rotate').click()
  await expect(page.getByRole('status')).toContainText('New code')
  const guest = await context.newPage()
  await guest.goto('/#invite=' + oldToken)
  await expect(guest.getByRole('alert')).toContainText('unavailable')
  await guest.goto('/?preview=2#invite=' + (await token()))
  await expect(guest.getByText(/One seat open/)).toBeVisible()
  await expect(guest).toHaveURL(/preview=2$/)
  await expect(button(page, 'Rotate')).toBeVisible()
  await guest.getByRole('dialog').getByRole('button', { name: 'Join room' }).click()
  await expect(guest.locator('.wallets')).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Room full')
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

test('A match that finishes in the background still displays its result', async ({ page }) => {
  await quick(page)
  await button(page, 'Take right free').click()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await step(page, 60000)
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.getByText('Final result')).toBeVisible()
  await expect(page.locator('.versus-row')).toHaveCount(3)
})

test('The local queue can expire, retry, and cancel without starting a match', async ({ page }) => {
  await button(page, 'Quick Play').click()
  await step(page, 61000)
  await button(page, 'Retry').click()
  await expect(page.getByRole('button', { name: /Computer offer/ })).toBeDisabled()
  await button(page, 'Cancel').click()
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await expect(button(page, 'Quick Play')).toBeVisible()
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
