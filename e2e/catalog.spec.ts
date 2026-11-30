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

  await page.getByRole('combobox', { name: 'Ordenar por:' }).click()
  await page.getByRole('option', { name: 'Menor preço' }).click()
  await expect(page).toHaveURL(/sort=price-asc/)
  await expect(cards(page).first()).toContainText('Lilac Hermit #243')

  // history restores the previous state
  await page.goBack()
  await expect(page.getByRole('combobox', { name: 'Ordenar por:' })).toHaveText('Listados recentemente')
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

test('changing page keeps the reader at the top of the catalog, not at the top of the page', async ({ page }) => {
  await page.goto('/')
  await expect(cards(page).first()).toBeVisible()
  await page.getByRole('link', { name: 'Página 2' }).scrollIntoViewIfNeeded()
  await page.getByRole('link', { name: 'Página 2' }).click()
  await expect(page).toHaveURL(/page=2/)
  // smooth scrolling settles on the catalog anchor
  await expect.poll(async () => page.evaluate(() => Math.round(document.getElementById('catalogo')!.getBoundingClientRect().top))).toBeLessThanOrEqual(20)
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200)
})

test('hero is a carousel: the dots pick the slide', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the carousel is the desktop/tablet banner')
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('SEJA DONO DO FUTURO')
  await page.getByRole('button', { name: 'Ir para o destaque 2' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('COLECIONE EDIÇÕES')
  await expect(page.getByRole('button', { name: 'Ir para o destaque 2' })).toHaveAttribute('aria-current', 'true')
})

test('applying a filter keeps the scroll position', async ({ page, isMobile }) => {
  test.skip(isMobile, 'filters are in a drawer on mobile')
  await page.goto('/')
  await expect(cards(page).first()).toBeVisible()
  await page.evaluate(() => document.getElementById('catalogo')!.scrollIntoView({ behavior: 'instant' }))
  const before = await page.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(200)
  await toggleFilter(page, /Fotografia/)
  await expect(page).toHaveURL(/fotografia/)
  await page.waitForTimeout(500)
  // the shorter result list may clamp the scroll, but the reader is never thrown to the top of the page
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200)
})

test('the menu marks the page you are on (Criadores, Aprenda, Mercado)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the top menu is desktop/tablet only')
  await page.goto('/')
  const menu = page.getByRole('navigation', { name: 'Principal' })
  await expect(menu.getByRole('link', { name: 'Início' })).toHaveAttribute('aria-current', 'page')
  await expect(menu.getByRole('link', { name: 'Mercado' })).not.toHaveAttribute('aria-current', 'page')
  await menu.getByRole('link', { name: 'Criadores' }).click()
  await expect(menu.getByRole('link', { name: 'Criadores' })).toHaveAttribute('aria-current', 'page')
  await expect(menu.getByRole('link', { name: 'Mercado' })).not.toHaveAttribute('aria-current', 'page')
  await menu.getByRole('link', { name: 'Aprenda' }).click()
  await expect(menu.getByRole('link', { name: 'Aprenda' })).toHaveAttribute('aria-current', 'page')
  await expect(menu.getByRole('link', { name: 'Criadores' })).not.toHaveAttribute('aria-current', 'page')
})
