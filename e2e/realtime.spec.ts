import { expect, test, type Page } from '@playwright/test'
import { addTwoApes, realtimeOnline as online, reviewOrder, signInWithWallet } from './helpers'

// Every change goes through the MSW handlers, which emit through the Socket.IO binding to the app's socket.io-client.
const mock = (page: Page, path: string, body: object) =>
  page.evaluate(
    ([p, b]) => fetch(`/__mock/${p}`, { method: 'POST', body: JSON.stringify(b) }).then((r) => r.json()),
    [path, body] as const,
  )
const card = (page: Page, name: string) => page.getByTestId('nft-card').filter({ hasText: name })

test('price and stock change via Socket.IO during checkout: summary updates and a stale quote cannot be confirmed (E2E 9)', async ({ page }) => {
  await signInWithWallet(page)
  await addTwoApes(page) // 2 × 1.19 + 0.016 = 2.396 ETH
  await online(page)
  await page.getByRole('button', { name: 'Conectar e finalizar' }).click()
  await reviewOrder(page)
  await expect(page.getByTestId('checkout-total')).toHaveText('2.396 ETH')

  await mock(page, 'emit', { nftId: 'nft-001', priceEth: '1.50' })
  await expect(page.getByText('O preço de Emerald Ape #042 mudou para 1.50 ETH. O resumo foi atualizado.')).toBeVisible()
  await expect(page.getByTestId('checkout-total')).toHaveText('3.016 ETH')
  await expect(page.getByText(/Os valores mudaram desde a revisão/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirmar compra' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Aceitar novos valores' }).click()
  await expect(page.getByRole('button', { name: 'Confirmar compra' })).toBeEnabled()

  // Stock drops below the 2 units in the cart: the buyer is told and confirming is blocked.
  await mock(page, 'emit', { nftId: 'nft-001', available: { '1-10': 1 } })
  await expect(page.getByText('Emerald Ape #042 (1/10) agora tem só 1 disponíveis.')).toBeVisible()
  await expect(page.getByText('Algum item ficou indisponível.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirmar compra' })).toBeDisabled()
})

test('nft.updated reaches the catalog and the detail page without a reload, and REST agrees after refresh (E2E 9)', async ({ page }) => {
  await page.goto('/nfts/nft-002')
  await online(page)
  await expect(page.getByText('1.69 ETH').filter({ visible: true })).toBeVisible()
  await mock(page, 'emit', { nftId: 'nft-002', priceEth: '2.25' })
  await expect(page.getByText('2.25 ETH').filter({ visible: true })).toBeVisible()

  await page.goto('/')
  await expect(card(page, 'Sage Nomad #009')).toContainText('2.25 ETH') // REST serves the same change the event carried
  await online(page)
  await mock(page, 'emit', { nftId: 'nft-002', available: { '1-1': 0, '1-10': 0, '1-50': 0, open: 0 } })
  await expect(card(page, 'Sage Nomad #009')).toContainText('ESGOTADO')
})

test('duplicated, stale and foreign events are ignored (E2E 10)', async ({ page }) => {
  await page.goto('/')
  await online(page)
  const sage = card(page, 'Sage Nomad #009')
  const v2 = await mock(page, 'emit', { nftId: 'nft-002', priceEth: '3.00' })
  const v3 = await mock(page, 'emit', { nftId: 'nft-002', priceEth: '4.00' })
  await expect(sage).toContainText('4.00 ETH')

  await mock(page, 'emit', { event: v2 }) // older version
  await mock(page, 'emit', { event: v3 }) // exact duplicate
  await mock(page, 'emit', { event: { ...v2, eventId: 'forged-old', data: { ...v2.data, priceEth: '9.00' } } }) // new id, old version
  await mock(page, 'emit', { event: { ...v3, eventId: 'foreign', version: 99, userId: 'another-user', data: { ...v3.data, priceEth: '7.00', version: 99 } } })
  // Events on one socket arrive in order: once this one shows, all of the above were already handled.
  await mock(page, 'emit', { nftId: 'nft-003', priceEth: '2.50' })
  await expect(card(page, 'Neon Vessel #552')).toContainText('2.50 ETH')
  await expect(sage).toContainText('4.00 ETH')
})

test('an order that settles while the socket is down is recovered from REST on reconnection (E2E 10)', async ({ page }) => {
  await signInWithWallet(page)
  await addTwoApes(page)
  await page.getByRole('button', { name: 'Conectar e finalizar' }).click()
  await reviewOrder(page)
  await online(page)

  // Outage of 4s: the order settles after 1.5s and its `order.updated` is lost. The fallback poll (15s) is too slow to
  // explain the confirmation, so it can only come from the reconnection refetch.
  await mock(page, 'disconnect', { ms: 4000 })
  await expect(page.getByText('Conexão em tempo real perdida. Reconectando…')).toBeVisible()
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByRole('heading', { name: 'Aguardando confirmação do pagamento…' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Seus NFTs agora estão na sua carteira' })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('Conexão em tempo real perdida. Reconectando…')).toHaveCount(0)
  await expect(page.getByTestId('order-total')).toHaveText('2.396 ETH')
})
