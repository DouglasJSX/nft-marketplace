import { http, HttpResponse, ws } from 'msw'
import { toSocketIo } from '@mswjs/socket.io-binding'
import { userFromToken } from './db'

// MSW strips the "/socket.io/" path before matching, so the link is the bare same-origin ws(s) URL.
const realtime = ws.link(location.origin.replace(/^http/, 'ws'))

export type RealtimeEvent = { eventId: string; type: string; resource: string; version: number; userId: string | null; occurredAt: string; data: unknown }

// Open connections and the user each one authenticated as (null = visitor: public events only).
const clients = new Set<{ io: ReturnType<typeof toSocketIo>; close: () => void; userId: string | null }>()
let blockedUntil = 0 // `/__mock/disconnect` refuses reconnections until then, to simulate an outage

// Public events (userId null) reach everyone; private ones only the sockets of that user.
export function send(event: RealtimeEvent) {
  for (const c of clients) if (event.userId === null || c.userId === event.userId) c.io.client.emit(event.type, event)
}

export function emit(type: string, resource: string, version: number, data: unknown, userId: string | null = null) {
  const event: RealtimeEvent = { eventId: crypto.randomUUID(), type, resource, version, userId, occurredAt: new Date().toISOString(), data }
  send(event)
  return event
}

export const socketHandlers = [
  realtime.addEventListener('connection', (connection) => {
    // Refused during an outage. The client gets a close without an error, so it retries on its connect timeout (realtime/socket.ts).
    if (Date.now() < blockedUntil) return connection.client.close()
    const io = toSocketIo(connection)
    const entry = { io, close: () => connection.client.close(), userId: null as string | null }
    clients.add(entry)

    // The binding advertises pingInterval 25s / pingTimeout 5s but never pings; without this the client drops every 30s.
    const ping = setInterval(() => connection.client.send('2'), 20_000)
    connection.client.addEventListener('close', () => {
      clearInterval(ping)
      clients.delete(entry)
    })

    // The binding auto-acks CONNECT and only decodes EVENT packets, so read handshake auth from the raw "40{...}" packet.
    connection.client.addEventListener('message', (event) => {
      if (typeof event.data !== 'string' || !event.data.startsWith('40')) return
      const auth = JSON.parse(event.data.slice(2) || '{}') as { token?: string }
      entry.userId = auth.token ? (userFromToken(`Bearer ${auth.token}`)?.user?.id ?? null) : null
    })
  }),

  // Drops every socket and refuses new ones for `ms` (default 0): events emitted meanwhile are lost, as in a real outage.
  http.post('/__mock/disconnect', async ({ request }) => {
    const { ms = 0 } = (await request.json().catch(() => ({}))) as { ms?: number }
    blockedUntil = Date.now() + ms
    clients.forEach((c) => c.close())
    return HttpResponse.json({ closed: true })
  }),
]
