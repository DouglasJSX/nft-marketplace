import { io } from 'socket.io-client'

// websocket only: the MSW Socket.IO binding intercepts WebSocket, not long-polling.
export const createSocket = (token?: string) =>
  io({ transports: ['websocket'], auth: token ? { token } : {}, autoConnect: false })
