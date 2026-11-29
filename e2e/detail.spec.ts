import { expect, test } from '@playwright/test'

test('direct access to a detail page renders it, and a missing NFT says so (E2E 2)', async ({ page }) => {
  await page.goto('/nfts/nft-001')
  await expect(page.getByRole('heading', { level: 1, name: 'Emerald Ape #042' })).toBeVisible()
  await expect(page.getByText('Mais desta coleção')).toBeVisible()

  await page.goto('/nfts/does-not-exist')
  await expect(page.getByRole('heading', { name: 'NFT não encontrado' })).toBeVisible()
  await page.getByRole('link', { name: 'Voltar ao catálogo' }).last().click()
  await expect(page).toHaveURL(/\/$/)
})

test('quantity is capped by the selected edition and the limit is announced', async ({ page }) => {
  await page.goto('/nfts/nft-001')
  await page.getByRole('radio', { name: '1/50' }).click()
  const more = page.getByRole('button', { name: 'Aumentar quantidade' })
  await more.click()
  await more.click()
  await expect(page.getByRole('group', { name: 'Quantidade' }).locator('output')).toHaveText('3')
  await expect(more).toBeDisabled()
  await expect(page.getByText('Limite: 3 unidades disponíveis nesta edição.')).toBeVisible()
})

test('an NFT with every edition sold out cannot be bought', async ({ page }) => {
  await page.goto('/nfts/nft-005')
  await expect(page.getByText('Todas as edições deste NFT estão esgotadas.')).toBeVisible()
  await expect(page.getByRole('radio', { name: /1\/50/ })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Aumentar quantidade' })).toBeDisabled()
})

test('opening a card from the catalog and going back restores the catalog state', async ({ page }) => {
  await page.goto('/?sort=price-desc')
  await page.getByTestId('nft-card').first().click()
  await expect(page).toHaveURL(/\/nfts\/nft-010/)
  await page.goBack()
  await expect(page).toHaveURL(/sort=price-desc/)
})
