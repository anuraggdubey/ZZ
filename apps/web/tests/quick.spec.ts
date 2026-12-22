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
  test.setTimeout(75000)
  const rival = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await Promise.all([page.goto('/'), rival.goto('/')])
    await Promise.all([chooseDuel(page), chooseDuel(rival)])
    await button(page, 'Quick Play').click()
    await expect(button(page, 'Cancel search')).toBeVisible({ timeout: 12000 })
    await button(rival, 'Quick Play').click()
    for (const player of [page, rival]) {
      await expect(player.locator('.auction-round')).toContainText('Round 1 / 1', { timeout: 15000 })
    }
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

    await expect(page.locator('.finish')).toBeVisible({ timeout: 45000 })
    await expect(rival.locator('.finish')).toBeVisible()
    await expect(page.locator('.versus-row small')).toContainText(['Paid 8', 'Paid 21'])
    await expect(rival.locator('.versus-row small')).toContainText(['Paid 21', 'Paid 8'])
    const scores = await page.locator('.versus-row b').allTextContents()
    expect(scores).toHaveLength(2)
    await expect(rival.locator('.versus-row b')).toHaveText(scores.reverse())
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
  test('Quick Play separates modes, cancels searches and pairs a fresh queue', async ({
    page,
    browser,
  }) => {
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
