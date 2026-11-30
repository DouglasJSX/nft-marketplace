import { expect, test } from '@playwright/test'

const ADDRESS = '0x1111111111111111111111111111111111111111'

test('wallets: validation errors, save, secondary "same as primary", and persistence after refresh (E2E 8)', async ({ page }) => {
  await page.goto('/carteiras')
  await expect(page).toHaveURL(/\/login\?redirect=%2Fcarteiras/) // private route
  await page.getByRole('textbox', { name: 'contato@email.com' }).fill('demo@kurio.test')
  await page.getByRole('textbox', { name: 'Senha' }).fill('Demo1234!')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page).toHaveURL(/\/carteiras$/)

  const primary = page.getByRole('form', { name: 'Carteira principal' })
  await primary.getByRole('button', { name: 'Salvar carteira' }).click()
  await expect(primary.getByText('Selecione uma rede.')).toBeVisible()
  await primary.getByLabel('Nome de exibição').fill('Principal')
  await primary.getByRole('combobox', { name: 'Rede' }).click()
  await page.getByRole('option', { name: 'Ethereum' }).click()
  await primary.getByLabel('Endereço da carteira').fill('0x123')
  await primary.getByRole('button', { name: 'Salvar carteira' }).click()
  await expect(primary.getByText(/endereço 0x com 40/)).toBeVisible()

  await primary.getByLabel('Endereço da carteira').fill(ADDRESS)
  await primary.getByRole('button', { name: 'Salvar carteira' }).click()
  await expect(primary.getByRole('status')).toHaveText('Carteira salva.')

  const secondary = page.getByRole('form', { name: 'Carteira secundária' })
  await page.getByLabel('Igual à carteira principal').check()
  await expect(secondary.getByLabel('Endereço da carteira')).toHaveValue(ADDRESS)
  await secondary.getByRole('button', { name: 'Salvar carteira' }).click()
  // Same address on both slots is rejected by the API, and the error lands on the field.
  await expect(secondary.getByText('já está cadastrado na outra carteira')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('form', { name: 'Carteira principal' }).getByLabel('Endereço da carteira')).toHaveValue(ADDRESS)
})
