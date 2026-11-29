import { expect, test, type Page } from '@playwright/test'

const setScenario = (page: Page, name: string) =>
  page.evaluate((n) => fetch('/__mock/scenario', { method: 'POST', body: JSON.stringify({ name: n }) }).then((r) => r.status), name)

async function signInAndReturn(page: Page) {
  await page.getByRole('textbox', { name: 'contato@email.com' }).fill('demo@kurio.test')
  await page.getByRole('textbox', { name: 'Senha' }).fill('Demo1234!')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

test('a visitor is sent to log in and comes back to favorite; the choice survives a refresh (E2E 4)', async ({ page }) => {
  await page.goto('/nfts/nft-001')
  await page.getByRole('button', { name: 'Favoritar' }).click()
  await expect(page).toHaveURL(/\/login\?redirect=%2Fnfts%2Fnft-001/)
  await signInAndReturn(page)
  await expect(page).toHaveURL(/\/nfts\/nft-001$/)

  const heart = page.getByRole('button', { name: 'Favoritar' })
  await expect(heart).toHaveAttribute('aria-pressed', 'false')
  const saved = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes('/api/favorites/'))
  await heart.click()
  await expect(heart).toHaveAttribute('aria-pressed', 'true') // optimistic: before the server answers
  await saved

  await page.reload()
  await expect(page.getByRole('button', { name: 'Favoritar' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Favoritar' }).click()
  await expect(page.getByRole('button', { name: 'Favoritar' })).toHaveAttribute('aria-pressed', 'false')
})

test('a failed favorite rolls back, says so, and works after recovery', async ({ page }) => {
  await page.goto('/login?redirect=/nfts/nft-001')
  await signInAndReturn(page)
  const heart = page.getByRole('button', { name: 'Favoritar' })
  await expect(heart).toHaveAttribute('aria-pressed', 'false')

  await setScenario(page, 'writeError')
  await heart.click()
  await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível atualizar' })).toBeVisible()
  await expect(heart).toHaveAttribute('aria-pressed', 'false')

  await setScenario(page, 'default')
  await heart.click()
  await expect(heart).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível atualizar' })).toHaveCount(0)
})
