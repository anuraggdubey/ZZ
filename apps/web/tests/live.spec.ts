import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
test('live room · two independent devices see competing bids and can switch', async ({ page, browser }) => {
  test.setTimeout(70000)
  const friend = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await page.goto('/')
    await button(page, 'Switch mode').click()
    await page.getByRole('button', { name: /Duel/ }).click()
    await button(page, 'Play a friend').click()
    await button(page, 'Create room').click()
    const readCode = async () => (await page.locator('button.room-code').innerText()).trim()
    const old = await readCode()
    await button(page, 'Rotate').click()
    await expect(page.locator('button.room-code')).not.toHaveText(old)
    const code = await readCode()
    const url = new URL(page.url())
    await friend.goto(url.href + '#invite=' + code)
    await expect(friend.locator('#room-entry')).toHaveValue(code)
    await friend.getByRole('dialog').getByRole('button', { name: 'Join room' }).click()
    const fighter = (p: Page, i: number) => p.locator('.auction-fighters button').nth(i)
    await expect(fighter(page, 1)).toBeVisible({ timeout: 12000 })
    await expect(fighter(friend, 1)).toHaveAttribute(
      'aria-label',
      (await fighter(page, 1).getAttribute('aria-label')) as string,
    )
    async function bid(p: Page, i: number, value: string) {
      await fighter(p, i).click()
      await p.getByLabel('Bid amount').fill(value)
      await button(p, 'Place bid').click()
    }
    const prices = (p: Page, i: number) => fighter(p, i).locator('.auction-bids b')
    await bid(page, 1, '17')
    await expect(prices(friend, 1)).toHaveText(['—', '17'])
    await bid(friend, 1, '24')
    await expect(page.locator('.auction-notice')).toContainText('Outbid')
    await expect(prices(page, 1)).toHaveText(['17', '24'])
    await bid(page, 0, '9')
    await expect(prices(friend, 0)).toHaveText(['—', '9'])
    await friend.reload()
    await expect(prices(friend, 1)).toHaveText(['24', '—'])
    await expect(page.locator('.flip')).toContainText('You paid 9', { timeout: 25000 })
    await expect(friend.locator('.wallets b')).toHaveText(['76', '91'])
    await expect(page.locator('.finish')).toBeVisible({ timeout: 20000 })
    await expect(friend.locator('.finish')).toBeVisible()
    const points = (p: Page) => p.locator('.versus-row b').allTextContents()
    expect(await points(page)).toHaveLength(2)
    expect(await points(friend)).toEqual((await points(page)).reverse())
  } finally {
    await friend.close()
  }
})
