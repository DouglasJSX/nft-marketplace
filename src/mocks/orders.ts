import Big from 'big.js'
import { delay, http, HttpResponse } from 'msw'
import { orderInput, orderSchema } from '@/api/orders'
import { fail } from './auth'
import { view as cartView } from './cart'
import { commit, db, userFromToken, type StoredOrder } from './db'
import { NFTS } from './fixtures'
import { updateNft } from './nfts'
import { getScenario, simulate } from './scenario'
import { emit } from './socket'

const SETTLE_MS = 1500 // how long a payment stays pending
const EXPLORERS: Record<string, string> = { ethereum: 'https://etherscan.io/tx/', polygon: 'https://polygonscan.com/tx/', solana: 'https://solscan.io/tx/' }
const fakeHash = () => `0x${[...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('')}`

async function guard(request: Request) {
  const blocked = await simulate()
  if (blocked) return { res: blocked }
  const userId = userFromToken(request.headers.get('Authorization'))?.user?.id
  return userId ? { userId } : { res: fail(401, 'session_expired', 'Sua sessão expirou. Entre novamente.') }
}

// The contract schema drops the server-only fields (owner, key, body, outcome).
const publicOrder = (order: StoredOrder) => orderSchema.parse(order)

// Payment resolves on a timer (which emits `order.updated`) and also lazily on read, so a pending order survives refreshes,
// reloads of the mock and reconnections, and always ends the same way. Terminal states never change again.
// On confirmation only the purchased quantities leave the cart, and the catalog stock drops (emitting `nft.updated`).
function settle(order: StoredOrder) {
  if (order.status !== 'pending' || Date.now() < order.resolveAt) return
  order.status = order.outcome
  order.version++
  if (order.outcome === 'declined') {
    order.failureReason = 'O pagamento foi recusado pela carteira. Seus itens continuam no carrinho.'
  } else {
    order.txHash = fakeHash()
    order.explorerUrl = EXPLORERS[order.network]! + order.txHash
    const cart = db.carts[order.userId]
    if (cart) {
      for (const bought of order.items) {
        const line = cart.items.find((i) => i.nftId === bought.nftId && i.editionId === bought.editionId)
        if (line) line.qty -= bought.qty
      }
      cart.items = cart.items.filter((i) => i.qty > 0)
      if (cart.coupon === order.quote.coupon?.code) cart.coupon = null // the coupon was spent on this order
    }
    for (const bought of order.items) {
      const left = (NFTS.find((n) => n.id === bought.nftId)?.editions.find((e) => e.id === bought.editionId)?.available ?? 0) - bought.qty
      updateNft(bought.nftId, { available: { [bought.editionId]: left } })
    }
  }
  commit()
  emit('order.updated', `order:${order.id}`, order.version, publicOrder(order), order.userId)
}

// Timers can fire a hair early (settle would then skip), and a reload of the mock loses them: margin, and re-arm on load.
const arm = (order: StoredOrder) => setTimeout(() => settle(order), Math.max(0, order.resolveAt - Date.now()) + 20)
db.orders.filter((o) => o.status === 'pending').forEach(arm)

// Also run by the cart read, so a buyer who left the receipt page mid-payment sees the cart as it ended up.
export const settlePending = (userId: string) => db.orders.filter((o) => o.userId === userId).forEach(settle)

export const orderHandlers = [
  http.post('/api/orders', async ({ request }) => {
    const g = await guard(request)
    if (g.res) return g.res
    const key = request.headers.get('Idempotency-Key')
    if (!key || key.length > 100) return fail(400, 'idempotency_key_required', 'Cabeçalho Idempotency-Key ausente ou inválido.')
    const parsed = orderInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(422, 'validation', 'Dados inválidos.', Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])))
    const body = JSON.stringify(parsed.data)

    // Same attempt: the order it already created. Same key with another body: a client bug, refused.
    const existing = db.orders.find((o) => o.userId === g.userId && o.key === key)
    if (existing) {
      if (existing.body !== body) return fail(409, 'idempotency_conflict', 'Esta chave de idempotência já foi usada com outro pedido.')
      settle(existing)
      return HttpResponse.json(publicOrder(existing))
    }

    // One payment at a time: a new attempt (another tab, a changed total after a timeout) waits for the pending one.
    settlePending(g.userId!)
    if (db.orders.some((o) => o.userId === g.userId && o.status === 'pending'))
      return fail(409, 'order_pending', 'Você já tem um pedido em processamento. Aguarde a confirmação antes de comprar de novo.')

    const input = parsed.data
    const wallet = db.wallets[g.userId!]?.[input.wallet]
    if (!wallet) return fail(422, 'validation', 'Carteira não cadastrada.', { wallet: 'Cadastre esta carteira antes de pagar.' })
    if (wallet.network !== input.network) return fail(422, 'validation', 'Rede incompatível.', { network: 'A carteira selecionada não está nesta rede.' })

    // Revalidate against the live catalog: stock, coupon and fees are recomputed by the cart quote.
    const cart = cartView(g.userId!)
    if (!cart.items.length) return fail(409, 'cart_empty', 'Seu carrinho está vazio.')
    if (cart.quote.issues.length) return fail(409, 'stock_conflict', 'Algum item ficou indisponível. Revise o carrinho.')
    if (!new Big(cart.quote.totalEth).eq(input.expectedTotalEth))
      return fail(409, 'quote_changed', 'Os valores do pedido mudaram. Revise e confirme novamente.')

    const order: StoredOrder = {
      id: crypto.randomUUID(),
      status: 'pending',
      version: 1,
      createdAt: new Date().toISOString(),
      buyer: { name: input.name, email: input.email },
      wallet: { label: wallet.label, address: wallet.address },
      network: input.network,
      items: orderSchema.shape.items.parse(cart.items), // drops the live `available`
      quote: { subtotalEth: cart.quote.subtotalEth, discountEth: cart.quote.discountEth, networkFeeEth: cart.quote.networkFeeEth, totalEth: cart.quote.totalEth, coupon: cart.quote.coupon },
      txHash: null,
      explorerUrl: null,
      failureReason: null,
      userId: g.userId!,
      key,
      body,
      resolveAt: Date.now() + SETTLE_MS,
      outcome: getScenario() === 'paymentDeclined' ? 'declined' : 'confirmed',
    }
    db.orders.push(order)
    commit()
    arm(order)
    if (getScenario() === 'orderTimeout') await delay('infinite') // created, but the answer is lost: only a retry with the same key recovers it
    return HttpResponse.json(publicOrder(order), { status: 201 })
  }),

  // Another user's order is a 404, not a 403: its existence is not disclosed.
  http.get('/api/orders/:id', async ({ request, params }) => {
    const g = await guard(request)
    if (g.res) return g.res
    const order = db.orders.find((o) => o.id === params.id && o.userId === g.userId)
    if (!order) return fail(404, 'not_found', 'Pedido não encontrado.')
    settle(order)
    return HttpResponse.json(publicOrder(order))
  }),
]
