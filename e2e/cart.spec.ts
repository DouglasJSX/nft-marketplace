import { expect, test } from '@playwright/test'

// nft-001 "Emerald Ape #042" costs 1.19 ETH; edition 1/10 has 2 units in stock.
test('a visitor builds a cart, applies coupons, keeps it after refresh and after signing in (E2E 5)', async ({ page }) => {
  await page.goto('/nfts/nft-001')
  await page.getByRole('radio', { name: '1/10' }).click()
  await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
  await page.getByRole('button', { name: /comprar/i }).click()

  await expect(page).toHaveURL(/\/carrinho$/)
  const total = page.getByTestId('cart-total')
  await expect(page.getByRole('link', { name: 'Emerald Ape #042', exact: true })).toBeVisible()
  await expect(total).toHaveText('2.396 ETH') // 2 × 1.19 + 0.016 network fee
  await expect(page.getByRole('button', { name: 'Aumentar quantidade de Emerald Ape #042' })).toBeDisabled() // stock limit

  await page.getByLabel('Código promocional').fill('NOPE')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'inválido' })).toBeVisible()
  await page.getByLabel('Código promocional').fill('KURIO20')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'expirou' })).toBeVisible()
  await page.getByLabel('Código promocional').fill('kurio10')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(total).toHaveText('2.158 ETH') // 2.38 − 0.238 + 0.016

  await page.reload()
  await expect(total).toHaveText('2.158 ETH')

  await page.getByRole('button', { name: 'Diminuir quantidade de Emerald Ape #042' }).click()
  await expect(total).toHaveText('1.087 ETH') // 1.19 − 0.119 + 0.016

  // Checkout needs an account: the visitor signs in and the same cart is waiting.
  await page.getByRole('button', { name: 'Conectar e finalizar' }).click()
  await expect(page).toHaveURL(/\/login\?redirect=%2Fpagamento/)
  await page.getByRole('textbox', { name: 'contato@email.com' }).fill('demo@kurio.test')
  await page.getByRole('textbox', { name: 'Senha' }).fill('Demo1234!')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page).toHaveURL(/\/pagamento$/)
  await page.goto('/carrinho')
  await expect(page.getByRole('link', { name: 'Emerald Ape #042', exact: true })).toBeVisible()
  await expect(total).toHaveText('1.087 ETH')

  await page.getByRole('button', { name: 'Remover Emerald Ape #042' }).click()
  await expect(page.getByRole('heading', { name: 'Seu carrinho está vazio' })).toBeVisible()
})

test('adding more than the stock is refused with a clear message', async ({ page }) => {
  await page.goto('/nfts/nft-001')
  await page.getByRole('radio', { name: '1/10' }).click()
  await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
  await page.getByRole('button', { name: /comprar/i }).click()
  await expect(page).toHaveURL(/\/carrinho$/)

  await page.goBack()
  await page.getByRole('radio', { name: '1/10' }).click()
  await page.getByRole('button', { name: /comprar/i }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'unidades disponíveis' })).toBeVisible()
})
