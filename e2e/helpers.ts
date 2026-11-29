import { expect, type Page } from '@playwright/test'

// Only once the app has booted (MSW running), otherwise the request reaches the static server.
export const setScenario = async (page: Page, name: string) =>
  expect(await page.evaluate((n) => fetch('/__mock/scenario', { method: 'POST', body: JSON.stringify({ name: n }) }).then((r) => r.status), name)).toBe(200)
// Signs in as the demo user and saves a primary wallet through the API (the wallet form is covered by wallets.spec).
export async function signInWithWallet(page: Page) {
  await page.goto('/login')
  await page.getByRole('textbox', { name: 'contato@email.com' }).fill('demo@kurio.test')
  await page.getByRole('textbox', { name: 'Senha' }).fill('Demo1234!')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page).not.toHaveURL(/\/login/)
  const status = await page.evaluate(() =>
    fetch('/api/wallets/primary', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('gm:session')}` },
      body: JSON.stringify({ label: 'Principal', network: 'ethereum', address: '0x1111111111111111111111111111111111111111' }),
    }).then((r) => r.status),
  )
  expect(status).toBe(200)
}

// nft-001 "Emerald Ape #042": 1.19 ETH, edition 1/10 has 2 units. 2 × 1.19 + 0.016 fee = 2.396 ETH.
export async function addTwoApes(page: Page) {
  await page.goto('/nfts/nft-001')
  await page.getByRole('radio', { name: '1/10' }).click()
  await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
  await page.getByRole('button', { name: /comprar/i }).click()
  await expect(page).toHaveURL(/\/carrinho$/)
}

export async function reviewOrder(page: Page) {
  await page.getByRole('radio', { name: /Principal/ }).check()
  await page.getByRole('button', { name: 'Conectar carteira' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Conectada' })).toBeVisible()
  await page.getByRole('button', { name: 'Revisar pedido' }).click()
  await expect(page.getByRole('heading', { name: 'Revise seu pedido' })).toBeVisible()
}

// The app's socket is connected (events emitted before this would be lost).
export const realtimeOnline = (page: Page) => expect(page.locator('[data-realtime="online"]')).toBeAttached()
