import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const fighter = (page: Page, side: number) => page.locator('.auction-fighters button').nth(side)
const prices = (page: Page, side: number) => fighter(page, side).locator('.auction-bids b')

async function chooseDuel(page: Page) {
  await button(page, 'Switch mode').click()
  await page.getByRole('button', { name: /Duel/ }).click()
}

async function bid(page: Page, side: number, amount: string) {
  await fighter(page, side).click()
  await page.getByLabel('Bid amount').fill(amount)
  await button(page, 'Place bid').click()
}

test('Quick Play pairs two devices for a Duel and preserves their bids through refresh', async ({
  page,
  browser,
}) => {
  test.setTimeout(148000)
  const rival = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await Promise.all([page.goto('/'), rival.goto('/')])
    const names = ['Rook_' + Date.now().toString().slice(-6), 'Mako_' + Date.now().toString().slice(-6)]
    for (const [index, client] of [page, rival].entries()) {
      await button(client, 'Player profile').click()
      await client.getByLabel('Player name').fill(names[index])
      await button(client, index ? 'Choose Zoro' : 'Choose Luffy').click()
      await button(client, 'Save profile').click()
      await expect(client.locator('.profile-confirm')).toBeVisible()
      await button(client, 'Play').click()
    }
    await Promise.all([chooseDuel(page), chooseDuel(rival)])
    await button(page, 'Quick Play').click()
    await expect(button(page, 'Cancel search')).toBeVisible({ timeout: 12000 })
    await button(rival, 'Quick Play').click()
    for (const player of [page, rival]) {
      await expect(player.locator('.auction-round')).toContainText('Round 1 / 1', { timeout: 15000 })
    }
    await expect(page.locator('.wallets .rivalry-name')).toHaveText(names)
    await expect(rival.locator('.wallets .rivalry-name')).toHaveText([...names].reverse())
    await page.getByRole('button', { name: /Rival profile/ }).click()
    await expect(page.getByRole('dialog')).toContainText(names[1])
    await expect(page.getByRole('dialog')).toContainText('1000 Elo')
    await button(page, 'Close').click()
    await bid(page, 0, '13')
    await expect(prices(rival, 0)).toHaveText(['—', '13'])
    await bid(rival, 0, '21')
    await expect(prices(page, 0)).toHaveText(['13', '21'])
    await expect(page.locator('.auction-notice')).toContainText('Outbid')
    await bid(page, 1, '8')
    await expect(prices(rival, 1)).toHaveText(['—', '8'])
    await rival.reload()
    await expect(prices(rival, 0)).toHaveText(['21', '—'])
    await expect(prices(rival, 1)).toHaveText(['—', '8'])

    await Promise.all(
      [page, rival].map(async (client) => {
        await expect(button(client, 'Kick')).toBeEnabled({ timeout: 40000 })
        await expect(client.locator('.fight-score b')).toHaveText(['0', '0'])
      }),
    )
    await expect(page.locator('.fight-player > div:first-of-type small')).toHaveText(names)
    await expect(rival.locator('.fight-player > div:first-of-type small')).toHaveText([...names].reverse())
    // Matching strikes stay in range even when the browsers send at different times.
    await Promise.all([page.keyboard.press('j'), rival.keyboard.press('j')])
    await expect(page.locator('.fight-buffs span')).toHaveText([/1 hit/, /1 hit/], { timeout: 12000 })
    await expect(button(page, 'Kick')).toBeEnabled()
    await page.keyboard.press('k')
    await expect(page.locator('.fight-buffs span')).toHaveText([/2 hits/, /1 hit/], { timeout: 12000 })
    const damage = await page.locator('.fight-score b').allTextContents()
    expect(Number(damage[0])).toBeGreaterThan(Number(damage[1]))
    await expect(rival.locator('.fight-score b')).toHaveText([...damage].reverse(), { timeout: 12000 })
    await expect(page.locator('.finish')).toBeVisible({ timeout: 72000 })
    await expect(rival.locator('.finish')).toBeVisible({ timeout: 12000 })
    await expect(page.locator('.versus-row small')).toContainText(['Paid 8', 'Paid 21'])
    await expect(rival.locator('.versus-row small')).toContainText(['Paid 21', 'Paid 8'])
    const scores = await page.locator('.versus-row b').allTextContents()
    expect(scores).toEqual(damage)
    await expect(rival.locator('.versus-row b')).toHaveText([...scores].reverse())
    const sign = Math.sign(Number(scores[0]) - Number(scores[1]))
    const delta = (s: number) => (s === 0 ? '0' : s > 0 ? '+16' : '-16')
    await expect(page.locator('.rating-change')).toHaveText([delta(sign), delta(-sign)])
    await expect(rival.locator('.rating-change')).toHaveText([delta(-sign), delta(sign)])
    await rival.reload()
    await expect(rival.locator('.finish .rivalry-name')).toHaveText([...names].reverse())
    await button(rival, 'Home').click()
    await button(rival, 'Leaderboard').click()
    await expect(rival.locator('.player-rating')).toContainText(String(1000 - 16 * sign))
    await expect(rival.locator('.player-rank')).toContainText('Rank #')
    await expect(rival.locator('.stat-card dd').first()).toHaveText(sign < 0 ? '1' : '0')
    await button(rival, 'View ' + names[0]).click()
    await expect(rival.getByRole('dialog')).toContainText('1 scored Quick Play match')
    await expect(rival.getByRole('dialog').locator('dd').nth(1)).toHaveText(sign < 0 ? '1' : '0')
    if (!process.env.ZZ_LIVE_URL) {
      await button(page, 'Quick Play').click()
      await expect(page.locator('.quick-summary')).toContainText('Duel')
      await button(page, 'Cancel search').click()
      await expect(button(page, 'Quick Play')).toBeVisible()
    }
  } finally {
    await rival.close()
  }
})

if (!process.env.ZZ_LIVE_URL) {
  test('Quick Play separates modes, cancels searches and pairs a fresh queue', async ({ page, browser }) => {
    test.setTimeout(35000)
    const rival = await browser.newPage()
    try {
      await Promise.all([page.goto('/'), rival.goto('/')])
      await chooseDuel(rival)
      for (const [player, mode] of [
        [page, 'Squad War'],
        [rival, 'Duel'],
      ] as const) {
        await button(player, 'Quick Play').click()
        await expect(player.locator('.quick-summary')).toContainText(mode)
        await expect(player.locator('.quick-panel')).toHaveAttribute('data-status', 'searching')
      }
      await rival.reload()
      await expect(rival.locator('.quick-summary')).toContainText('Duel')
      for (const player of [page, rival]) {
        await button(player, 'Cancel search').click()
        await expect(button(player, 'Quick Play')).toBeVisible()
        await expect(player.locator('.auction')).toHaveCount(0)
      }

      await chooseDuel(page)
      await button(page, 'Quick Play').click()
      await expect(button(page, 'Cancel search')).toBeVisible()
      await button(rival, 'Quick Play').click()
      await expect(page.locator('.auction-round')).toContainText('Round 1 / 1', { timeout: 10000 })
      await bid(page, 1, '19')
      await expect(prices(rival, 1)).toHaveText(['—', '19'])
    } finally {
      await rival.close()
    }
  })
}
