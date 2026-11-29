import { expect, test, type Page } from '@playwright/test'

const cards = (page: Page) => page.getByTestId('nft-card')
const status = (page: Page) => page.getByRole('status').filter({ hasText: /NFTs? encontrados?/ })

// Filters live in a sidebar on wide screens and in a drawer on narrow ones.
async function toggleFilter(page: Page, label: RegExp) {
  const open = page.getByRole('button', { name: /Abrir filtros|^Filtros$/ }).first()
  const drawer = await open.isVisible()
  if (drawer) await open.click()
  await page.locator('label:visible', { hasText: label }).click()
  if (drawer) await page.keyboard.press('Escape')
}

test('search, combined filters, sort and pagination live in the URL and survive history and refresh (E2E 1)', async ({ page }) => {
  await page.goto('/')
  await expect(status(page)).toHaveText(/36 NFTs encontrados/)
  await expect(cards(page)).toHaveCount(9)

  await page.getByRole('link', { name: 'Página 2' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(cards(page).first()).toContainText('Amber Echo #305')

  // a filter change returns to page 1
  await toggleFilter(page, /Arte digital/)
  await expect(page).not.toHaveURL(/page=/)
  await expect(page).toHaveURL(/category/)
  await expect(status(page)).toHaveText(/4 NFTs encontrados/)

  // combined with search
  await page.getByRole('searchbox', { name: 'Buscar NFTs' }).fill('golden')
  await expect(page).toHaveURL(/q=golden/)
  await expect(status(page)).toHaveText(/2 NFTs encontrados/)
  await expect(cards(page).first()).toContainText('Amber Echo #305')

  await page.getByLabel('Ordenar por:').selectOption('price-asc')
  await expect(page).toHaveURL(/sort=price-asc/)
  await expect(cards(page).first()).toContainText('Lilac Hermit #243')

  // history restores the previous state
  await page.goBack()
  await expect(page.getByLabel('Ordenar por:')).toHaveValue('recent')
  await expect(cards(page).first()).toContainText('Amber Echo #305')

  // and so does a refresh
  await page.reload()
  await expect(status(page)).toHaveText(/2 NFTs encontrados/)
  await expect(page.getByRole('searchbox', { name: 'Buscar NFTs' })).toHaveValue('golden')
})

test('a search with no matches shows the empty state with a way out', async ({ page }) => {
  await page.goto('/?q=zzzz')
  await expect(page.getByText('Nenhum NFT encontrado')).toBeVisible()
  await page.getByRole('button', { name: 'Limpar filtros' }).last().click()
  await expect(cards(page)).toHaveCount(9)
})

test('garbage in the URL falls back to defaults instead of breaking the page', async ({ page }) => {
  await page.goto('/?page=abc&sort=nope&tab=x&minPrice=oops')
  await expect(cards(page)).toHaveCount(9)
})
