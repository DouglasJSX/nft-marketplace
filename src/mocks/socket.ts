import { ws } from 'msw'
import { toSocketIo } from '@mswjs/socket.io-binding'

// MSW strips the "/socket.io/" path before matching, so the link is the bare same-origin ws(s) URL.
const realtime = ws.link(location.origin.replace(/^http/, 'ws'))

export const socketHandlers = [
  realtime.addEventListener('connection', (connection) => {
    const io = toSocketIo(connection)

    // The binding advertises pingInterval 25s / pingTimeout 5s but never pings; without this the client drops every 30s.
    const ping = setInterval(() => connection.client.send('2'), 20_000)
    connection.client.addEventListener('close', () => clearInterval(ping))

    // The binding auto-acks CONNECT and only decodes EVENT packets, so read handshake auth from the raw "40{...}" packet.
    connection.client.addEventListener('message', (event) => {
      if (typeof event.data !== 'string' || !event.data.startsWith('40')) return
      const auth = JSON.parse(event.data.slice(2) || '{}') as { token?: string }
      io.client.emit('session.ready', { authenticated: Boolean(auth.token), token: auth.token ?? null })
    })
  }),
]
