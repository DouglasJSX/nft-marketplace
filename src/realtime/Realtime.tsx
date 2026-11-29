import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Big from 'big.js'
import { z } from 'zod'
import { sessionQuery } from '@/api/auth'
import { cartQuery } from '@/api/cart'
import { getToken } from '@/api/client'
import { nftKeys, nftSchema, type Nft, type NftList } from '@/api/nfts'
import { orderQuery, orderSchema } from '@/api/orders'
import { withUnit } from '@/lib/money'
import { createSocket } from './socket'

const envelope = z.object({
  eventId: z.string(),
  type: z.string(),
  resource: z.string(),
  version: z.number().int(),
  userId: z.string().nullable(),
  occurredAt: z.string(),
  data: z.unknown(),
})
const toast = 'pointer-events-auto max-w-md rounded-md border border-primary bg-surface-card px-4 py-3 text-sm text-text-primary shadow-lg'

// One socket per session: a sign-in, logout or user switch closes the old one (and its listeners) and opens a new one,
// so events of a previous session can never touch the next user's cache.
export function Realtime() {
  const qc = useQueryClient()
  const { data: user, isPending } = useQuery(sessionQuery)
  const uid = user?.id ?? null
  const [link, setLink] = useState<'connecting' | 'online' | 'offline'>('connecting')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (isPending) return
    const socket = createSocket(getToken() ?? undefined)
    const seen = new Set<string>()
    const versions = new Map<string, number>()
    let connectedOnce = false
    let active = true // an async handler may finish after a session switch: it must not touch the next user's UI

    // Duplicates, versions not newer than the last applied one and private events of another user are dropped.
    const accept = (type: string, raw: unknown) => {
      const e = envelope.safeParse(raw)
      if (!e.success || e.data.type !== type || seen.has(e.data.eventId)) return null
      seen.add(e.data.eventId)
      if (e.data.userId !== null && e.data.userId !== uid) return null
      if (e.data.version <= (versions.get(e.data.resource) ?? 0)) return null
      versions.set(e.data.resource, e.data.version)
      return e.data.data
    }

    socket.on('nft.updated', async (raw: unknown) => {
      const parsed = nftSchema.safeParse(accept('nft.updated', raw))
      if (!parsed.success) return
      const next = parsed.data
      // A REST answer may already hold a newer version than the event: never regress it.
      const pick = (n: Nft) => (n.id === next.id && n.version < next.version ? next : n)
      qc.setQueriesData<Nft | NftList>({ queryKey: nftKeys.all }, (old) =>
        !old ? old : 'items' in old ? { ...old, items: old.items.map(pick) } : pick(old),
      )

      // The cart quote is computed by the API: reread it, then tell the buyer what changed in their cart.
      const before = qc.getQueryData(cartQuery.queryKey)?.items.filter((i) => i.nftId === next.id)
      if (!before?.length) return
      await qc.invalidateQueries({ queryKey: cartQuery.queryKey })
      const after = qc.getQueryData(cartQuery.queryKey)
      const line = after?.items.find((i) => before.some((b) => b.id === i.id))
      if (!line || !active) return // bought or removed meanwhile, or the session changed
      const old = before.find((b) => b.id === line.id)!
      if (!new Big(old.priceEth).eq(line.priceEth)) setNotice(`O preço de ${line.name} mudou para ${withUnit(line.priceEth)}. O resumo foi atualizado.`)
      else if (after!.quote.issues.some((i) => i.itemId === line.id))
        setNotice(line.available === 0 ? `${line.name} (${line.editionLabel}) esgotou.` : `${line.name} (${line.editionLabel}) agora tem só ${line.available} disponíveis.`)
    })

    socket.on('order.updated', (raw: unknown) => {
      const parsed = orderSchema.safeParse(accept('order.updated', raw))
      if (!parsed.success) return
      const order = parsed.data
      qc.setQueryData(orderQuery(order.id).queryKey, (old) => (old && old.version >= order.version ? old : order))
      if (order.status === 'confirmed') void qc.invalidateQueries({ queryKey: cartQuery.queryKey }) // purchased lines left the cart
    })

    // Events sent while disconnected are lost: after a reconnection, refetch every active query from REST.
    socket.on('connect', () => {
      setLink('online')
      if (connectedOnce) void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== sessionQuery.queryKey[0] })
      connectedOnce = true
    })
    socket.on('disconnect', () => setLink('offline'))
    socket.connect()

    return () => {
      socket.removeAllListeners()
      active = false
      socket.disconnect()
      setLink('connecting')
      setNotice('')
    }
  }, [qc, uid, isPending])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 8000)
    return () => clearTimeout(t)
  }, [notice])

  // Always mounted, so screen readers announce the messages that appear in it. `data-realtime` lets E2E wait for the socket.
  return (
    <div role="status" aria-live="polite" data-realtime={link} className="pointer-events-none fixed inset-x-4 bottom-24 z-40 flex flex-col items-center gap-2 md:bottom-6">
      {link === 'offline' && <p className={toast}>Conexão em tempo real perdida. Reconectando…</p>}
      {notice && <p className={toast}>{notice}</p>}
    </div>
  )
}
