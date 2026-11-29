import { expect, test } from '@playwright/test'

test('skip link is the first tab stop and moves focus to the content (E2E 11)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard-first flow')
  await page.goto('/')
  await page.waitForLoadState('networkidle') // Tab before the app boots lands on nothing
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Pular para o conteúdo' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#conteudo$/)
})

test('detail tabs and edition radios work with the arrow keys and roving tabindex', async ({ page }) => {
  await page.goto('/nfts/nft-001')
  await page.waitForLoadState('networkidle')
  const radios = page.getByRole('radiogroup', { name: 'Edição' }).getByRole('radio')
  const first = radios.first()
  await first.focus()
  await page.keyboard.press('ArrowRight')
  await expect(radios.nth(1)).toBeFocused()
  await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true')
  await expect(first).toHaveAttribute('tabindex', '-1')

  const tabs = page.getByRole('tablist', { name: 'Informações do NFT' }).getByRole('tab')
  await tabs.first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(tabs.nth(1)).toBeFocused()
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'tab-reviews')
  await page.keyboard.press('Home')
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
})

test('filter drawer traps focus, closes with Escape and returns focus to its trigger', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the drawer only exists on narrow screens')
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  const trigger = page.getByRole('button', { name: 'Abrir filtros' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Filtros' })
  await expect(dialog).toBeVisible()
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('invalid form: errors are announced, tied to fields and the first invalid field gets focus', async ({ page }) => {
  await page.goto('/cadastro')
  await page.getByRole('button', { name: /^Criar conta|^Cadastrar/ }).click()
  const invalid = page.locator('input[aria-invalid="true"]')
  expect(await invalid.count()).toBeGreaterThan(0)
  await expect(invalid.first()).toBeFocused()
  for (const input of await invalid.all()) {
    const id = await input.getAttribute('aria-describedby')
    expect(id).toBeTruthy()
    await expect(page.locator(`[id="${id}"]`)).toHaveAttribute('role', 'alert')
  }
})

for (const width of [390, 768, 1440]) {
  test(`no horizontal overflow at ${width}px`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'sets its own viewport')
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/', '/nfts/nft-001', '/login', '/cadastro']) {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(over, `${path} @${width}`).toBeLessThanOrEqual(0)
    }
  })
}
