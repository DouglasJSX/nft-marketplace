import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { api } from './client'

// Money travels as a decimal string (never number): see lib/money.ts for the arithmetic.
export const decimal = z.string().regex(/^\d+(\.\d+)?$/)

export const CATEGORIES = [
  { id: 'arte-digital', label: 'Arte digital' },
  { id: 'fotografia', label: 'Fotografia' },
  { id: 'musica', label: 'Música' },
  { id: 'arte-3d', label: 'Arte 3D' },
  { id: 'colecionaveis', label: 'Colecionáveis' },
  { id: 'generativa', label: 'Generativa' },
  { id: 'jogos', label: 'Jogos' },
  { id: 'assinaturas', label: 'Assinaturas' },
  { id: 'utilidade', label: 'Utilidade' },
] as const
export const NETWORKS = [
  { id: 'ethereum', label: 'Ethereum' },
  { id: 'polygon', label: 'Polygon' },
  { id: 'solana', label: 'Solana' },
] as const
export const SORTS = [
  { id: 'recent', label: 'Listados recentemente' },
  { id: 'price-asc', label: 'Menor preço' },
  { id: 'price-desc', label: 'Maior preço' },
  { id: 'name', label: 'Nome (A–Z)' },
] as const
export const TABS = [
  { id: 'all', label: 'Todos os NFTs' },
  { id: 'new', label: 'Novos lançamentos' },
  { id: 'trending', label: 'Em alta' },
] as const

export const nftSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.enum(['emerald', 'hat', 'noir', 'golden']),
  priceEth: decimal,
  compareAtEth: decimal.nullable(),
  collection: z.string(),
  category: z.enum(CATEGORIES.map((c) => c.id) as [string, ...string[]]),
  network: z.enum(NETWORKS.map((n) => n.id) as [string, ...string[]]),
  tokenId: z.string(),
  attributes: z.array(z.string()),
  description: z.string(),
  rating: z.number(),
  reviewCount: z.number().int(),
  editions: z.array(z.object({ id: z.string(), label: z.string(), available: z.number().int().min(0) })),
  // Monotonic per NFT; realtime events will carry it so the client can drop stale updates.
  version: z.number().int(),
  isNew: z.boolean(),
  trending: z.boolean(),
})
export type Nft = z.infer<typeof nftSchema>

const facet = z.array(z.object({ id: z.string(), count: z.number().int() }))
export const nftListSchema = z.object({
  items: z.array(nftSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
  facets: z.object({
    category: facet,
    network: facet,
    price: z.object({ min: decimal, max: decimal }),
  }),
})
export type NftList = z.infer<typeof nftListSchema>

export type CatalogParams = {
  q?: string
  category?: string[]
  network?: string[]
  minPrice?: string
  maxPrice?: string
  tab?: (typeof TABS)[number]['id']
  sort?: (typeof SORTS)[number]['id']
  page?: number
  pageSize?: number
  exclude?: string
  collection?: string
}

export const getNfts = async (params: CatalogParams, signal?: AbortSignal): Promise<NftList> =>
  nftListSchema.parse((await api.get('/nfts', { params, signal })).data)

export const getNft = async (id: string, signal?: AbortSignal): Promise<Nft> =>
  nftSchema.parse((await api.get(`/nfts/${encodeURIComponent(id)}`, { signal })).data)

export const getFeaturedNft = async (signal?: AbortSignal): Promise<Nft> =>
  nftSchema.parse((await api.get('/nfts/featured', { signal })).data)

export const nftKeys = {
  all: ['nfts'] as const,
  featured: ['nfts', 'featured'] as const,
  list: (params: CatalogParams) => ['nfts', 'list', params] as const,
  detail: (id: string) => ['nfts', 'detail', id] as const,
}

// The key holds the exact params sent to the API, so a response can only ever land in the cache entry it was requested for;
// out-of-order answers cannot overwrite a newer query. keepPreviousData keeps the grid on screen while the next page loads.
export const nftListQuery = (params: CatalogParams) =>
  queryOptions({
    queryKey: nftKeys.list(params),
    queryFn: ({ signal }) => getNfts(params, signal),
    placeholderData: keepPreviousData,
  })

export const featuredNftQuery = queryOptions({
  queryKey: nftKeys.featured,
  queryFn: ({ signal }) => getFeaturedNft(signal),
})

export const nftDetailQuery = (id: string) =>
  queryOptions({ queryKey: nftKeys.detail(id), queryFn: ({ signal }) => getNft(id, signal) })
