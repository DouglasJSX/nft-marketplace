import { http, HttpResponse } from 'msw'
import { socketHandlers } from './socket'

export const handlers = [
  http.get('/api/health', () => HttpResponse.json({ status: 'ok', mocks: true })),
  ...socketHandlers,
]
