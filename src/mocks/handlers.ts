import { http, HttpResponse } from 'msw'
import { authHandlers } from './auth'
import { cartHandlers } from './cart'
import { favoriteHandlers } from './favorites'
import { nftHandlers } from './nfts'
import { orderHandlers } from './orders'
import { SCENARIOS, setScenario, type Scenario } from './scenario'
import { profileHandlers } from './profile'
import { walletHandlers } from './wallets'
import { socketHandlers } from './socket'

export const handlers = [
  http.get('/api/health', () => HttpResponse.json({ status: 'ok', mocks: true })),
  ...authHandlers,
  ...nftHandlers,
  ...favoriteHandlers,
  ...cartHandlers,
  ...walletHandlers,
  ...profileHandlers,
  ...orderHandlers,
  // Control endpoints so Playwright (and a human with devtools) can switch scenarios at runtime.
  http.post('/__mock/scenario', async ({ request }) => {
    const { name } = (await request.json()) as { name?: Scenario }
    if (!name || !SCENARIOS.includes(name)) return HttpResponse.json({ error: 'unknown scenario' }, { status: 400 })
    setScenario(name)
    return HttpResponse.json({ scenario: name })
  }),
  http.post('/__mock/reset', () => {
    setScenario('default')
    return HttpResponse.json({ scenario: 'default' })
  }),
  ...socketHandlers,
]
