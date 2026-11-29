import { expect, test, type Page } from '@playwright/test'

const setScenario = (page: Page, name: string) =>
  page.evaluate((n) => fetch('/__mock/scenario', { method: 'POST', body: JSON.stringify({ name: n }) }).then((r) => r.status), name)

test('slow network: skeletons hold the layout, then give way to content (E2E 12)', async ({ page }) => {
  await page.goto('/?scenario=slow')
  const skeleton = page.getByLabel('Carregando NFTs')
  await expect(skeleton).toBeVisible()
  await expect(page.getByTestId('nft-card')).toHaveCount(9, { timeout: 10_000 })
  await expect(skeleton).toBeHidden()
})

test('server errors show feedback and a retry recovers once the backend is back (E2E 12)', async ({ page }) => {
  await page.goto('/?scenario=error')
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar o catálogo')
  expect(await setScenario(page, 'default')).toBe(200)
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByTestId('nft-card')).toHaveCount(9)
  await expect(page.getByRole('alert')).toBeHidden()
})

test('connection failure is reported the same way', async ({ page }) => {
  await page.goto('/?scenario=offline')
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar o catálogo')
})

test('detail page: a failure offers retry and recovers', async ({ page }) => {
  await page.goto('/nfts/nft-001?scenario=error')
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar o NFT')
  await setScenario(page, 'default')
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Emerald Ape #042' })).toBeVisible()
})

test('out-of-order responses never overwrite the newest query', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('nft-card')).toHaveCount(9)
  await setScenario(page, 'outOfOrder') // 1st request answers in 1.5s, 2nd in 0.1s
  const search = page.getByRole('searchbox', { name: 'Buscar NFTs' })
  await search.fill('ivory')
  await page.waitForTimeout(450) // past the debounce: request #1 is now in flight
  await search.fill('ivory baron')
  const found = page.getByRole('status').filter({ hasText: /encontrado/ })
  await expect(found).toHaveText(/1 NFT encontrado/)
  await page.waitForTimeout(2000) // the stale answer for "ivory" lands now
  await expect(found).toHaveText(/1 NFT encontrado/)
  await expect(page.getByTestId('nft-card')).toHaveCount(1)
})
