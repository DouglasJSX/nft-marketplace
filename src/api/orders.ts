import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { sessionQuery } from './auth'
import { itemSchema, quoteSchema } from './cart'
import { api } from './client'
import { decimal, NETWORKS } from './nfts'
import { SLOTS } from './wallets'

const networkIds = NETWORKS.map((n) => n.id) as [string, ...string[]]

// The fields the buyer fills in. Shared by the form and the mock API.
export const buyerInput = z.object({
  name: z.string().trim().min(2, 'Use ao menos 2 caracteres.').max(40, 'Use no máximo 40 caracteres.'),
  email: z.email('Informe um e-mail válido.'),
  wallet: z.enum(SLOTS, 'Selecione uma carteira.'),
  network: z.enum(networkIds, 'Selecione uma rede.'),
  note: z.string().trim().max(280, 'Use no máximo 280 caracteres.'),
})
export type BuyerInput = z.infer<typeof buyerInput>
// `expectedTotalEth` is the total the buyer reviewed: the API refuses the order if its own quote no longer matches.
export const orderInput = buyerInput.extend({ expectedTotalEth: decimal })
export type OrderInput = z.infer<typeof orderInput>

export const orderSchema = z.object({
  id: z.string(),
  status: z.enum(['pending', 'confirmed', 'declined']),
  version: z.number().int(),
  createdAt: z.string(),
  buyer: z.object({ name: z.string(), email: z.string() }),
  wallet: z.object({ label: z.string(), address: z.string() }),
  network: z.string(),
  // Snapshot taken when the order was created: later catalog changes never touch it.
  items: z.array(itemSchema.omit({ available: true })),
  quote: quoteSchema.omit({ issues: true }),
  txHash: z.string().nullable(),
  explorerUrl: z.url({ protocol: /^https$/ }).nullable(), // rendered as a link: never javascript: or http:
  failureReason: z.string().nullable(),
})
export type Order = z.infer<typeof orderSchema>

// Private cache entry (not in PUBLIC_KEYS). `order.updated` (realtime/Realtime.tsx) settles it; a reconnection refetches it.
// The slow poll while pending is only a safety net for a socket that never comes back.
export const orderQuery = (id: string) =>
  queryOptions({
    queryKey: ['orders', id],
    queryFn: async ({ signal }) => orderSchema.parse((await api.get(`/orders/${encodeURIComponent(id)}`, { signal })).data),
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 15_000 : false),
  })

// One key per attempt: resending the same body (double click, retry after a timeout, refresh) reuses the key, so the API
// answers with the order it already created. A different body (or another user on this tab) is a new attempt with a new key.
const ATTEMPT_KEY = 'gm:order-attempt'
function attemptKey(input: OrderInput, uid: string | undefined) {
  const body = JSON.stringify({ ...input, uid })
  try {
    const saved = JSON.parse(sessionStorage.getItem(ATTEMPT_KEY) ?? 'null') as { key: string; body: string } | null
    if (saved?.body === body) return saved.key
    const key = crypto.randomUUID()
    sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify({ key, body }))
    return key
  } catch {
    return crypto.randomUUID() // storage blocked: only the in-flight click is protected (the button is disabled)
  }
}
// Once an answer arrives the key has done its job: the order page tracks the order by id, and a later purchase is new.
const clearAttempt = () => {
  try {
    sessionStorage.removeItem(ATTEMPT_KEY)
  } catch {
    /* storage blocked */
  }
}

export function useCreateOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: OrderInput) => {
      const key = attemptKey(input, qc.getQueryData(sessionQuery.queryKey)?.id)
      // Shorter than the default 10s so a lost answer surfaces quickly; retrying is safe thanks to the key.
      const res = await api.post('/orders', input, { headers: { 'Idempotency-Key': key }, timeout: 5000 })
      return orderSchema.parse(res.data)
    },
    onSuccess: clearAttempt,
  })
}

export const connectWallet = async (slot: (typeof SLOTS)[number]) =>
  z.object({ address: z.string() }).parse((await api.post(`/wallets/${slot}/connect`)).data)
