import { http, HttpResponse } from 'msw'
import { SLOTS, walletInput, type Slot } from '@/api/wallets'
import { fail } from './auth'
import { commit, db, userFromToken } from './db'
import { getScenario, simulate } from './scenario'

async function guard(request: Request) {
  const blocked = await simulate()
  if (blocked) return { res: blocked }
  const userId = userFromToken(request.headers.get('Authorization'))?.user?.id
  return userId ? { userId } : { res: fail(401, 'session_expired', 'Sua sessão expirou. Entre novamente.') }
}
const view = (userId: string) => ({ primary: null, secondary: null, ...db.wallets[userId] })

export const walletHandlers = [
  http.get('/api/wallets', async ({ request }) => {
    const g = await guard(request)
    return g.res ?? HttpResponse.json(view(g.userId!))
  }),

  http.put('/api/wallets/:slot', async ({ request, params }) => {
    const g = await guard(request)
    if (g.res) return g.res
    if (getScenario() === 'writeError') return fail(500, 'internal', 'Erro interno do servidor.')
    const slot = params.slot as Slot
    if (!SLOTS.includes(slot)) return fail(404, 'not_found', 'Carteira não encontrada.')
    const parsed = walletInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(422, 'validation', 'Dados inválidos.', Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])))
    const other = view(g.userId!)[slot === 'primary' ? 'secondary' : 'primary']
    if (other && other.address.toLowerCase() === parsed.data.address.toLowerCase() && other.network === parsed.data.network)
      return fail(409, 'wallet_duplicate', 'Este endereço já está cadastrado na outra carteira.', { address: 'Este endereço já está cadastrado na outra carteira.' })
    db.wallets[g.userId!] = { ...view(g.userId!), [slot]: parsed.data }
    commit()
    return HttpResponse.json(view(g.userId!))
  }),

  // Simulated wallet handshake for checkout: answers with the address, or a refusal in the `walletRejected` scenario.
  http.post('/api/wallets/:slot/connect', async ({ request, params }) => {
    const g = await guard(request)
    if (g.res) return g.res
    const wallet = view(g.userId!)[params.slot as Slot]
    if (!SLOTS.includes(params.slot as Slot) || !wallet) return fail(404, 'not_found', 'Carteira não encontrada.')
    if (getScenario() === 'walletRejected') return fail(403, 'wallet_rejected', 'A conexão foi recusada na carteira.')
    return HttpResponse.json({ address: wallet.address })
  }),
]
