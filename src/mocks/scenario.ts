import { delay } from 'msw'

// Network conditions the mock layer can simulate. Reproducible: no randomness, only request order.
// `writeError`: reads work, every write (favorites, ...) answers 500 — exercises optimistic rollback.
// Checkout: `paymentDeclined` (orders end declined), `orderTimeout` (a new order is created but its answer never arrives),
// `walletRejected` (the wallet refuses the connection).
export const SCENARIOS = ['default', 'empty', 'slow', 'outOfOrder', 'error', 'offline', 'timeout', 'writeError', 'paymentDeclined', 'orderTimeout', 'walletRejected'] as const
export type Scenario = (typeof SCENARIOS)[number]

const KEY = 'gm:scenario'
const isScenario = (v: unknown): v is Scenario => SCENARIOS.includes(v as Scenario)

let current: Scenario = 'default'
let requests = 0

export const getScenario = () => current
export function setScenario(next: Scenario) {
  current = next
  requests = 0
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* storage blocked: the scenario lives for this page load only */
  }
}

// `?scenario=slow` selects a scenario, `?reset=1` restores the known default. Both are consumed from the URL on boot.
export function applyUrlControls() {
  const url = new URL(location.href)
  try {
    if (url.searchParams.get('reset') === '1') localStorage.removeItem(KEY)
    const fromUrl = url.searchParams.get('scenario')
    if (isScenario(fromUrl)) localStorage.setItem(KEY, fromUrl)
    const stored = localStorage.getItem(KEY)
    if (isScenario(stored)) current = stored
  } catch {
    /* storage blocked */
  }
  if (url.searchParams.has('scenario') || url.searchParams.has('reset')) {
    url.searchParams.delete('scenario')
    url.searchParams.delete('reset')
    history.replaceState(null, '', url)
  }
}

// Applies latency/failure to a catalog request. Returns a Response when the scenario short-circuits it.
export async function simulate(): Promise<Response | undefined> {
  const n = ++requests
  switch (current) {
    case 'slow':
      await delay(2500)
      return
    case 'outOfOrder':
      await delay(n % 2 === 1 ? 1500 : 100) // odd requests answer late: the newest query is answered first
      return
    case 'error':
      await delay(150)
      return Response.json({ error: { code: 'internal', message: 'Erro interno do servidor.' } }, { status: 500 })
    case 'offline':
      return Response.error()
    case 'timeout':
      await delay('infinite')
      return
    default:
      await delay(120)
  }
}
