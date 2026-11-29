import { io } from 'socket.io-client'

// websocket only: the MSW Socket.IO binding intercepts WebSocket, not long-polling.
// Backoff capped at 2s and a 3s connect timeout (default 20s, and a refused attempt may never error), so an outage is
// reconciled soon after it ends.
export const createSocket = (token?: string) =>
  io({ transports: ['websocket'], auth: token ? { token } : {}, autoConnect: false, reconnectionDelayMax: 2000, timeout: 3000 })
