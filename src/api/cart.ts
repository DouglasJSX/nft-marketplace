import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { sessionQuery } from './auth'
import { api, ApiError, getToken } from './client'
import { decimal, nftSchema } from './nfts'

// Shared by the forms and the mock API, so the client and the "server" reject the same inputs.
export const addItemInput = z.object({ nftId: z.string(), editionId: z.string(), qty: z.number().int().min(1) })
export const qtyInput = z.object({ qty: z.number().int().min(1, 'A quantidade mínima é 1.') })
export const couponInput = z.object({ code: z.string().trim().min(1, 'Informe um código promocional.') })

export const itemSchema = z.object({
  id: z.string(),
  nftId: z.string(),
  name: z.string(),
  image: nftSchema.shape.image,
  tokenId: z.string(),
  editionId: z.string(),
  editionLabel: z.string(),
  priceEth: decimal,
  totalEth: decimal,
  qty: z.number().int(),
  available: z.number().int(), // current stock of this edition
})
export const quoteSchema = z.object({
  subtotalEth: decimal,
  discountEth: decimal,
  networkFeeEth: decimal,
  totalEth: decimal,
  coupon: z.object({ code: z.string(), label: z.string() }).nullable(),
  issues: z.array(z.object({ itemId: z.string(), code: z.enum(['unavailable', 'qty_exceeds']) })),
})
const cartSchema = z.object({ items: z.array(itemSchema), quote: quoteSchema })
export type Cart = z.infer<typeof cartSchema>
export type CartItem = z.infer<typeof itemSchema>

// Private cache entry (not in PUBLIC_KEYS): logout or a user switch drops it. Visitors have a cart too (see X-Cart-Id in client.ts).
export const cartQuery = queryOptions({
  queryKey: ['cart'],
  queryFn: async ({ signal }) => cartSchema.parse((await api.get('/cart', { signal })).data),
})

// Waits for the session probe: a stale token must not trigger the "expired" redirect from a public page.
export function useCart() {
  const { isPending } = useQuery(sessionQuery)
  const query = useQuery({ ...cartQuery, enabled: !isPending })
  return { ...query, count: query.data?.items.reduce((n, i) => n + i.qty, 0) ?? 0 }
}

export const cartApi = {
  add: (v: z.infer<typeof addItemInput>) => api.post('/cart/items', v),
  setQty: ({ id, qty }: { id: string; qty: number }) => api.patch(`/cart/items/${encodeURIComponent(id)}`, { qty }),
  remove: (id: string) => api.delete(`/cart/items/${encodeURIComponent(id)}`),
  applyCoupon: (code: string) => api.put('/cart/coupon', { code }),
  removeCoupon: () => api.delete('/cart/coupon'),
}

// Every write answers with the whole cart, so the cache is set from the response. One queue keeps fast clicks in order.
export function useCartAction<V>(request: (v: V) => Promise<{ data: unknown }>) {
  const qc = useQueryClient()
  return useMutation({
    scope: { id: 'cart' },
    mutationFn: async (v: V) => cartSchema.parse((await request(v)).data),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: cartQuery.queryKey }) // a slower read must not overwrite the write
      return { token: getToken() }
    },
    // The session changed while this was in flight (logout, expiry, sign-in): the answer belongs to someone else.
    onSuccess: (cart, _v, ctx) => {
      if (ctx?.token === getToken()) qc.setQueryData(cartQuery.queryKey, cart)
    },
    // A stock conflict means the cached availability is stale: reread it so the "+" button reflects reality.
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409) void qc.invalidateQueries({ queryKey: cartQuery.queryKey })
    },
  })
}

// After sign-in the visitor's cart moves into the account (the server merges and clamps by stock). Best effort.
export const mergeGuestCart = () => api.post('/cart/merge').catch(() => {})
