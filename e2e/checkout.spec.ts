import { expect, test, type Page } from '@playwright/test'

// Only once the app has booted (MSW running), otherwise the request reaches the static server.
const setScenario = async (page: Page, name: string) =>
  expect(await page.evaluate((n) => fetch('/__mock/scenario', { method: 'POST', body: JSON.stringify({ name: n }) }).then((r) => r.status), name)).toBe(200)
// Read straight from the mock db: proves the API holds exactly one order, whatever the UI shows.
const orderCount = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('gm:db:v1') ?? '{}').orders ?? []).length as number)

// Signs in as the demo user and saves a primary wallet through the API (the wallet form is covered by wallets.spec).
async function signInWithWallet(page: Page) {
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
async function addTwoApes(page: Page) {
  await page.goto('/nfts/nft-001')
  await page.getByRole('radio', { name: '1/10' }).click()
  await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
  await page.getByRole('button', { name: /comprar/i }).click()
  await expect(page).toHaveURL(/\/carrinho$/)
}

async function reviewOrder(page: Page) {
  await page.getByRole('radio', { name: /Principal/ }).check()
  await page.getByRole('button', { name: 'Conectar carteira' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Conectada' })).toBeVisible()
  await page.getByRole('button', { name: 'Revisar pedido' }).click()
  await expect(page.getByRole('heading', { name: 'Revise seu pedido' })).toBeVisible()
}

test('full purchase: catalog → cart → payment → confirmed receipt (E2E 6)', async ({ page }) => {
  await signInWithWallet(page)
  await addTwoApes(page)
  await page.getByRole('button', { name: 'Conectar e finalizar' }).click()
  await expect(page).toHaveURL(/\/pagamento$/)
  await expect(page.getByTestId('checkout-total')).toHaveText('2.396 ETH')

  // Validation before review: an empty name and no wallet are refused.
  await page.getByLabel('Nome de exibição').fill('')
  await page.getByRole('button', { name: 'Revisar pedido' }).click()
  await expect(page.getByText('Use ao menos 2 caracteres.')).toBeVisible()
  await expect(page.getByText('Selecione uma carteira.')).toBeVisible()
  await page.getByLabel('Nome de exibição').fill('Colecionador Demo')

  await reviewOrder(page)
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page).toHaveURL(/\/pedidos\/[\w-]+$/)
  await expect(page.getByRole('heading', { name: 'Seus NFTs agora estão na sua carteira' })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByTestId('order-total')).toHaveText('2.396 ETH')
  await expect(page.getByText('Emerald Ape #042')).toBeVisible()
  await expect(page.getByRole('link', { name: /Ver no explorador/ })).toHaveAttribute('href', /^https:\/\/etherscan\.io\/tx\/0x[0-9a-f]{64}$/)

  // The receipt is the stored snapshot: it survives a refresh unchanged, and the purchased units left the cart.
  await page.reload()
  await expect(page.getByTestId('order-total')).toHaveText('2.396 ETH')
  await page.goto('/carrinho')
  await expect(page.getByRole('heading', { name: 'Seu carrinho está vazio' })).toBeVisible()
})

test('wallet refusal, declined payment and repeated clicks keep one order and the cart intact (E2E 7)', async ({ page }) => {
  await signInWithWallet(page)
  await addTwoApes(page)
  await page.goto('/pagamento')
  await expect(page.getByTestId('checkout-total')).toHaveText('2.396 ETH')

  await setScenario(page, 'walletRejected')
  await page.getByRole('radio', { name: /Principal/ }).check()
  await page.getByRole('button', { name: 'Conectar carteira' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'recusada na carteira' })).toBeVisible()

  await setScenario(page, 'paymentDeclined')
  await reviewOrder(page)
  await page.getByRole('button', { name: 'Confirmar compra' }).dblclick()
  await expect(page.getByRole('heading', { name: 'Pagamento recusado' })).toBeVisible({ timeout: 10_000 })
  expect(await orderCount(page)).toBe(1)

  await page.getByRole('link', { name: 'Voltar ao pagamento' }).click()
  await expect(page.getByTestId('checkout-total')).toHaveText('2.396 ETH') // items preserved
})

test('a timeout after the order was created is recovered by retrying the same attempt (E2E 7)', async ({ page }) => {
  await signInWithWallet(page)
  await addTwoApes(page)
  await page.goto('/pagamento')
  await expect(page.getByTestId('checkout-total')).toHaveText('2.396 ETH')
  await setScenario(page, 'orderTimeout')
  await reviewOrder(page)

  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Não recebemos a resposta do pedido' })).toBeVisible({ timeout: 10_000 })
  expect(await orderCount(page)).toBe(1) // the API did create it

  // Same body → same Idempotency-Key → the API answers with the order it already has (the scenario only hangs new orders).
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page).toHaveURL(/\/pedidos\/[\w-]+$/)
  await expect(page.getByRole('heading', { name: 'Seus NFTs agora estão na sua carteira' })).toBeVisible({ timeout: 10_000 })
  expect(await orderCount(page)).toBe(1)
})

test('orders API: stale total refused, same key replays, same key + other body conflicts, one pending order at a time, other users get 404', async ({ page }) => {
  await signInWithWallet(page)
  await addTwoApes(page)
  const result = await page.evaluate(async () => {
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('gm:session')}`, 'Idempotency-Key': 'k-1' }
    const body = { name: 'Demo', email: 'demo@kurio.test', wallet: 'primary', network: 'ethereum', note: '', expectedTotalEth: '2.396' }
    const post = (b: object, key = 'k-1') => fetch('/api/orders', { method: 'POST', headers: { ...headers, 'Idempotency-Key': key }, body: JSON.stringify(b) })
    const code = async (r: Response) => ((await r.json()) as { error: { code: string } }).error.code
    const stale = await code(await post({ ...body, expectedTotalEth: '1' }, 'k-0'))
    const first = await post(body)
    const again = await post(body)
    const other = await code(await post({ ...body, note: 'outro' }))
    const secondTab = await code(await post(body, 'k-2')) // new key while the first order is still pending
    const id = ((await first.json()) as { id: string }).id
    return { stale, first: first.status, again: again.status, sameId: ((await again.json()) as { id: string }).id === id, other, secondTab, id }
  })
  expect(result).toMatchObject({ stale: 'quote_changed', first: 201, again: 200, sameId: true, other: 'idempotency_conflict', secondTab: 'order_pending' })

  const foreign = await page.evaluate(async (id) => {
    const reg = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'outra', email: 'outra@kurio.test', password: 'Outra1234!' }),
    })
    const { token } = (await reg.json()) as { token: string }
    return (await fetch(`/api/orders/${id}`, { headers: { Authorization: `Bearer ${token}` } })).status
  }, result.id)
  expect(foreign).toBe(404)
})
