import { expect, test, type Page } from '@playwright/test'
import { addTwoApes, realtimeOnline, reviewOrder, setScenario, signInWithWallet } from './helpers'

// Read straight from the mock db: proves the API holds exactly one order, whatever the UI shows.
const orderCount = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('gm:db:v1') ?? '{}').orders ?? []).length as number)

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
  await realtimeOnline(page)

  // The answer is lost, but the order settles on the server and its events empty the cart while the client waits.
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Não recebemos a resposta do pedido' })).toBeVisible({ timeout: 10_000 })
  expect(await orderCount(page)).toBe(1) // the API did create it

  // Same body → same Idempotency-Key → the API answers with the order it already has (the scenario only hangs new orders).
  await page.getByRole('button', { name: 'Recuperar pedido' }).click()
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
