import { http, HttpResponse } from 'msw'
import { fail } from './auth'
import { commit, db, userFromToken } from './db'
import { NFTS } from './fixtures'
import { getScenario, simulate } from './scenario'

// Every favorites route needs a valid session; returns the user id or the 401 to send.
async function guard(request: Request) {
  const blocked = await simulate()
  if (blocked) return { res: blocked }
  const userId = userFromToken(request.headers.get('Authorization'))?.user?.id
  return userId ? { userId } : { res: fail(401, 'session_expired', 'Sua sessão expirou. Entre novamente.') }
}

export const favoriteHandlers = [
  http.get('/api/favorites', async ({ request }) => {
    const g = await guard(request)
    return g.res ?? HttpResponse.json({ ids: db.favorites[g.userId!] ?? [] })
  }),

  // PUT/DELETE are idempotent: repeating one leaves the same state.
  http.put('/api/favorites/:nftId', async ({ request, params }) => {
    const g = await guard(request)
    if (g.res) return g.res
    if (getScenario() === 'writeError') return fail(500, 'internal', 'Erro interno do servidor.')
    const id = String(params.nftId)
    if (!NFTS.some((n) => n.id === id)) return fail(404, 'not_found', 'NFT não encontrado.')
    const ids = (db.favorites[g.userId!] ??= [])
    if (!ids.includes(id)) ids.push(id)
    commit()
    return HttpResponse.json({ ids })
  }),

  http.delete('/api/favorites/:nftId', async ({ request, params }) => {
    const g = await guard(request)
    if (g.res) return g.res
    if (getScenario() === 'writeError') return fail(500, 'internal', 'Erro interno do servidor.')
    db.favorites[g.userId!] = (db.favorites[g.userId!] ?? []).filter((id) => id !== params.nftId)
    commit()
    return HttpResponse.json({ ids: db.favorites[g.userId!] })
  }),
]
