import Big from 'big.js'
import { http, HttpResponse } from 'msw'
import { CATEGORIES, NETWORKS, TABS, SORTS, type CatalogParams, type Nft, type NftList } from '@/api/nfts'
import { commit, db } from './db'
import { NFTS } from './fixtures'
import { getScenario, simulate } from './scenario'
import { emit, send, type RealtimeEvent } from './socket'

// Live price/stock changes are stored over the fixtures, so REST answers and refreshes agree with the events sent.
for (const nft of NFTS) {
  const o = db.catalog[nft.id]
  if (!o) continue
  nft.priceEth = o.priceEth
  nft.version = o.version
  nft.editions.forEach((e) => (e.available = o.available[e.id] ?? e.available))
}

// The single way the catalog changes (purchases, `/__mock/emit`): bump the version, persist, then announce `nft.updated`.
export function updateNft(id: string, change: { priceEth?: string; available?: Record<string, number> }) {
  const nft = NFTS.find((n) => n.id === id)
  if (!nft) return null
  if (change.priceEth) nft.priceEth = change.priceEth
  nft.editions.forEach((e) => (e.available = Math.max(0, change.available?.[e.id] ?? e.available)))
  nft.version++
  db.catalog[id] = { priceEth: nft.priceEth, version: nft.version, available: Object.fromEntries(nft.editions.map((e) => [e.id, e.available])) }
  commit()
  return emit('nft.updated', `nft:${id}`, nft.version, nft)
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

type Filters = Required<Pick<CatalogParams, 'category' | 'network'>> & CatalogParams

// `skip` drops one dimension so the sidebar counts show what each option would add (disjunctive facets).
function filter(items: Nft[], f: Filters, skip?: 'category' | 'network') {
  const q = f.q ? fold(f.q.trim()) : ''
  return items.filter(
    (n) =>
      (!q || fold(`${n.name} ${n.collection} ${n.tokenId}`).includes(q)) &&
      (skip === 'category' || !f.category.length || f.category.includes(n.category)) &&
      (skip === 'network' || !f.network.length || f.network.includes(n.network)) &&
      (!f.minPrice || new Big(n.priceEth).gte(f.minPrice)) &&
      (!f.maxPrice || new Big(n.priceEth).lte(f.maxPrice)) &&
      (f.tab !== 'new' || n.isNew) &&
      (f.tab !== 'trending' || n.trending) &&
      (!f.collection || n.collection === f.collection) &&
      n.id !== f.exclude,
  )
}

const sorters: Record<(typeof SORTS)[number]['id'], (a: Nft, b: Nft) => number> = {
  recent: () => 0, // fixture order is already newest-first and Array.sort is stable
  'price-asc': (a, b) => new Big(a.priceEth).cmp(b.priceEth),
  'price-desc': (a, b) => new Big(b.priceEth).cmp(a.priceEth),
  name: (a, b) => a.name.localeCompare(b.name),
}

const oneOf = <T extends string>(value: string | null, allowed: readonly { id: T }[]) =>
  allowed.find((a) => a.id === value)?.id

function parse(url: URL): Filters & { pageSize: number } {
  const p = url.searchParams
  const decimalParam = (k: string) => (/^\d+(\.\d+)?$/.test(p.get(k) ?? '') ? p.get(k)! : undefined)
  return {
    q: p.get('q') ?? undefined,
    category: p.getAll('category'),
    network: p.getAll('network'),
    minPrice: decimalParam('minPrice'),
    maxPrice: decimalParam('maxPrice'),
    tab: oneOf(p.get('tab'), TABS),
    sort: oneOf(p.get('sort'), SORTS),
    page: Math.max(1, Number(p.get('page')) || 1),
    pageSize: Math.min(50, Math.max(1, Number(p.get('pageSize')) || 9)),
    exclude: p.get('exclude') ?? undefined,
    collection: p.get('collection') ?? undefined,
  }
}

function list(url: URL): NftList {
  const f = parse(url)
  const all = getScenario() === 'empty' ? [] : NFTS
  const matched = filter(all, f).sort(sorters[f.sort ?? 'recent'])
  const totalPages = Math.max(1, Math.ceil(matched.length / f.pageSize))
  const page = Math.min(f.page!, totalPages)
  const prices = NFTS.map((n) => new Big(n.priceEth))
  const count = (dim: 'category' | 'network', id: string) => filter(all, f, dim).filter((n) => n[dim] === id).length
  return {
    items: matched.slice((page - 1) * f.pageSize, page * f.pageSize),
    page,
    pageSize: f.pageSize,
    total: matched.length,
    totalPages,
    facets: {
      category: CATEGORIES.map((c) => ({ id: c.id, count: count('category', c.id) })),
      network: NETWORKS.map((n) => ({ id: n.id, count: count('network', n.id) })),
      price: {
        min: prices.reduce((m, v) => (v.lt(m) ? v : m)).toFixed(2),
        max: prices.reduce((m, v) => (v.gt(m) ? v : m)).toFixed(2),
      },
    },
  }
}

export const nftHandlers = [
  http.get('/api/nfts', async ({ request }) => (await simulate()) ?? HttpResponse.json(list(new URL(request.url)))),
  // Declared before `/:id` so "featured" is not read as an NFT id. Featured = the deepest discount.
  http.get('/api/nfts/featured', async () => {
    const failed = await simulate()
    if (failed) return failed
    const discount = (n: Nft) => (n.compareAtEth ? new Big(n.compareAtEth).minus(n.priceEth) : new Big(0))
    const featured = NFTS.reduce((best, n) => (discount(n).gt(discount(best)) ? n : best))
    return getScenario() === 'empty'
      ? HttpResponse.json({ error: { code: 'not_found', message: 'Sem destaque.' } }, { status: 404 })
      : HttpResponse.json(featured)
  }),
  http.get('/api/nfts/:id', async ({ params }) => {
    const failed = await simulate()
    if (failed) return failed
    const nft = getScenario() === 'empty' ? undefined : NFTS.find((n) => n.id === params.id)
    return nft
      ? HttpResponse.json(nft)
      : HttpResponse.json({ error: { code: 'not_found', message: 'NFT não encontrado.' } }, { status: 404 })
  }),
  // Playwright/devtools: `{ nftId, priceEth?, available? }` changes the catalog for real; `{ event }` resends a raw event
  // (to exercise duplicates and stale versions on the client) without touching any data.
  http.post('/__mock/emit', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { nftId?: string; priceEth?: string; available?: Record<string, number>; event?: RealtimeEvent }
    if (body.event) {
      send(body.event)
      return HttpResponse.json(body.event)
    }
    if (body.priceEth && !/^\d+(\.\d+)?$/.test(body.priceEth)) return HttpResponse.json({ error: 'priceEth must be a decimal string' }, { status: 400 })
    const event = body.nftId ? updateNft(body.nftId, body) : null
    return event ? HttpResponse.json(event) : HttpResponse.json({ error: 'unknown nftId' }, { status: 404 })
  }),
]
