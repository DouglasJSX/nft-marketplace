import Big from 'big.js'
import { http, HttpResponse } from 'msw'
import { addItemInput, couponInput, qtyInput, type Cart } from '@/api/cart'
import { fail } from './auth'
import { commit, db, userFromToken } from './db'
import { NFTS } from './fixtures'
import { settlePending } from './orders'
import { getScenario, simulate } from './scenario'

const NETWORK_FEE = '0.016'
// "KURIO10" works; "KURIO20" exists but is past its date. Anything else is unknown.
const COUPONS: Record<string, { label: string; percent: number; expired?: boolean }> = {
  KURIO10: { label: 'Desconto de 10% (KURIO10)', percent: 10 },
  KURIO20: { label: 'Desconto de 20% (KURIO20)', percent: 20, expired: true },
}

const itemId = (nftId: string, editionId: string) => `${nftId}_${editionId}`
const stockOf = (nftId: string, editionId: string) => NFTS.find((n) => n.id === nftId)?.editions.find((e) => e.id === editionId)?.available

// Everything the UI shows comes from here: prices and stock are read from the catalog at request time, money via Big.
export function view(key: string): Cart {
  const cart = db.carts[key] ?? { items: [], coupon: null }
  const items = cart.items.flatMap((i) => {
    const nft = NFTS.find((n) => n.id === i.nftId)
    const edition = nft?.editions.find((e) => e.id === i.editionId)
    if (!nft || !edition) return []
    return [
      {
        id: itemId(i.nftId, i.editionId),
        nftId: nft.id,
        name: nft.name,
        image: nft.image,
        tokenId: nft.tokenId,
        editionId: edition.id,
        editionLabel: edition.label,
        priceEth: nft.priceEth,
        totalEth: new Big(nft.priceEth).times(i.qty).toFixed(),
        qty: i.qty,
        available: edition.available,
      },
    ]
  })
  const subtotal = items.reduce((sum, i) => sum.plus(i.totalEth), new Big(0))
  const coupon = cart.coupon ? COUPONS[cart.coupon] : undefined
  const discount = coupon && !coupon.expired ? subtotal.times(coupon.percent).div(100) : new Big(0)
  const fee = items.length ? NETWORK_FEE : '0'
  return {
    items,
    quote: {
      subtotalEth: subtotal.toFixed(),
      discountEth: discount.toFixed(),
      networkFeeEth: fee,
      totalEth: subtotal.minus(discount).plus(fee).toFixed(),
      coupon: cart.coupon && coupon && !coupon.expired ? { code: cart.coupon, label: coupon.label } : null,
      issues: items.flatMap<Cart['quote']['issues'][number]>((i) =>
        i.available === 0 ? [{ itemId: i.id, code: 'unavailable' as const }] : i.qty > i.available ? [{ itemId: i.id, code: 'qty_exceeds' as const }] : [],
      ),
    },
  }
}

// A signed-in request uses the account's cart; a visitor one uses the id the client keeps. A dead token is a 401.
async function guard(request: Request, write = false) {
  const blocked = await simulate()
  if (blocked) return { res: blocked }
  if (write && getScenario() === 'writeError') return { res: fail(500, 'internal', 'Erro interno do servidor.') }
  const auth = request.headers.get('Authorization')
  const guest = request.headers.get('X-Cart-Id')
  const owner = auth ? userFromToken(auth)?.user?.id : guest ? `guest:${guest}` : undefined
  if (owner) return { key: owner }
  return { res: auth ? fail(401, 'session_expired', 'Sua sessão expirou. Entre novamente.') : fail(400, 'bad_request', 'Carrinho não identificado.') }
}

const stockError = (available: number) =>
  fail(409, 'stock_conflict', available === 0 ? 'Esta edição está esgotada.' : `Só há ${available} ${available === 1 ? 'unidade disponível' : 'unidades disponíveis'} nesta edição.`)

const fieldErrors = (issues: { path: PropertyKey[]; message: string }[]) => Object.fromEntries(issues.map((i) => [String(i.path[0]), i.message]))

export const cartHandlers = [
  http.get('/api/cart', async ({ request }) => {
    const g = await guard(request)
    if (!g.res && !g.key!.startsWith('guest:')) settlePending(g.key!)
    return g.res ?? HttpResponse.json(view(g.key!))
  }),

  // The quote alone, for checkout to revalidate against (F6).
  http.get('/api/cart/quote', async ({ request }) => {
    const g = await guard(request)
    return g.res ?? HttpResponse.json(view(g.key!).quote)
  }),

  http.post('/api/cart/items', async ({ request }) => {
    const g = await guard(request, true)
    if (g.res) return g.res
    const parsed = addItemInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(422, 'validation', 'Dados inválidos.', fieldErrors(parsed.error.issues))
    const { nftId, editionId, qty } = parsed.data
    const available = stockOf(nftId, editionId)
    if (available === undefined) return fail(404, 'not_found', 'NFT ou edição não encontrados.')
    const cart = (db.carts[g.key!] ??= { items: [], coupon: null })
    const line = cart.items.find((i) => i.nftId === nftId && i.editionId === editionId)
    if ((line?.qty ?? 0) + qty > available) return stockError(available)
    if (line) line.qty += qty
    else cart.items.push({ nftId, editionId, qty })
    commit()
    return HttpResponse.json(view(g.key!), { status: 201 })
  }),

  http.patch('/api/cart/items/:id', async ({ request, params }) => {
    const g = await guard(request, true)
    if (g.res) return g.res
    const parsed = qtyInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(422, 'validation', 'Dados inválidos.', fieldErrors(parsed.error.issues))
    const line = db.carts[g.key!]?.items.find((i) => itemId(i.nftId, i.editionId) === params.id)
    if (!line) return fail(404, 'not_found', 'Item não encontrado no carrinho.')
    const available = stockOf(line.nftId, line.editionId) ?? 0
    if (parsed.data.qty > available) return stockError(available)
    line.qty = parsed.data.qty
    commit()
    return HttpResponse.json(view(g.key!))
  }),

  // Idempotent: removing an item that is already gone answers with the current cart.
  http.delete('/api/cart/items/:id', async ({ request, params }) => {
    const g = await guard(request, true)
    if (g.res) return g.res
    const cart = db.carts[g.key!]
    if (cart) cart.items = cart.items.filter((i) => itemId(i.nftId, i.editionId) !== params.id)
    commit()
    return HttpResponse.json(view(g.key!))
  }),

  http.put('/api/cart/coupon', async ({ request }) => {
    const g = await guard(request, true)
    if (g.res) return g.res
    const parsed = couponInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(422, 'validation', 'Dados inválidos.', fieldErrors(parsed.error.issues))
    const code = parsed.data.code.toUpperCase()
    const coupon = COUPONS[code]
    if (!coupon) return fail(422, 'coupon_invalid', 'Código promocional inválido.')
    if (coupon.expired) return fail(422, 'coupon_expired', 'Este código promocional expirou.')
    ;(db.carts[g.key!] ??= { items: [], coupon: null }).coupon = code
    commit()
    return HttpResponse.json(view(g.key!))
  }),

  http.delete('/api/cart/coupon', async ({ request }) => {
    const g = await guard(request, true)
    if (g.res) return g.res
    if (db.carts[g.key!]) db.carts[g.key!]!.coupon = null
    commit()
    return HttpResponse.json(view(g.key!))
  }),

  // Called right after sign-in: the visitor's lines join the account's, clamped to the stock still available.
  http.post('/api/cart/merge', async ({ request }) => {
    const g = await guard(request, true)
    if (g.res) return g.res
    const guest = request.headers.get('X-Cart-Id')
    const from = guest ? db.carts[`guest:${guest}`] : undefined
    if (!from || !request.headers.get('Authorization')) return HttpResponse.json(view(g.key!))
    const mine = (db.carts[g.key!] ??= { items: [], coupon: null })
    for (const item of from.items) {
      const line = mine.items.find((i) => i.nftId === item.nftId && i.editionId === item.editionId)
      const qty = Math.min((line?.qty ?? 0) + item.qty, stockOf(item.nftId, item.editionId) ?? 0)
      if (qty < 1) continue
      if (line) line.qty = qty
      else mine.items.push({ ...item, qty })
    }
    mine.coupon ??= from.coupon
    delete db.carts[`guest:${guest}`]
    commit()
    return HttpResponse.json(view(g.key!))
  }),
]
