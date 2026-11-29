import { http, HttpResponse } from 'msw'
import { passwordInput, profileInput } from '@/api/profile'
import { fail, publicUser } from './auth'
import { commit, db, hashPassword, userFromToken } from './db'
import { getScenario, simulate } from './scenario'

const fieldErrors = (issues: { path: PropertyKey[]; message: string }[]) => Object.fromEntries(issues.map((i) => [String(i.path[0]), i.message]))

// Common prelude: network scenario, then the signed-in user (401 otherwise), then the `writeError` scenario.
async function guard(request: Request) {
  const blocked = await simulate()
  if (blocked) return { res: blocked }
  const found = userFromToken(request.headers.get('Authorization'))
  const user = found?.user
  if (!user)
    return {
      res: fail(401, 'session_expired', 'Sua sessão expirou. Entre novamente.'),
    }
  if (getScenario() === 'writeError') return { res: fail(500, 'internal', 'Erro interno do servidor.') }
  return { user, token: found!.token }
}

export const profileHandlers = [
  http.put('/api/profile', async ({ request }) => {
    const g = await guard(request)
    if (g.res) return g.res
    const parsed = profileInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(422, 'validation', 'Dados inválidos.', fieldErrors(parsed.error.issues))
    const { displayName, username, email, avatar } = parsed.data
    const me = g.user!
    if (db.users.some((u) => u.id !== me.id && u.email === email.toLowerCase()))
      return fail(409, 'email_taken', 'Este e-mail já está cadastrado.', {
        email: 'Este e-mail já está cadastrado.',
      })
    if (db.users.some((u) => u.id !== me.id && u.username.toLowerCase() === username.toLowerCase()))
      return fail(409, 'username_taken', 'Este nome de usuário já existe.', {
        username: 'Este nome de usuário já existe.',
      })
    Object.assign(me, {
      displayName,
      username,
      email: email.toLowerCase(),
      avatar,
    })
    commit()
    return HttpResponse.json(publicUser(me))
  }),

  http.put('/api/profile/password', async ({ request }) => {
    const g = await guard(request)
    if (g.res) return g.res
    const parsed = passwordInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(422, 'validation', 'Dados inválidos.', fieldErrors(parsed.error.issues))
    const me = g.user!
    const { currentPassword, newPassword } = parsed.data
    if ((await hashPassword(currentPassword, me.salt)) !== me.hash)
      return fail(422, 'wrong_password', 'Senha atual incorreta.', {
        currentPassword: 'Senha atual incorreta.',
      })
    if (currentPassword === newPassword) return fail(422, 'same_password', 'A nova senha deve ser diferente da atual.', { newPassword: 'A nova senha deve ser diferente da atual.' })
    me.salt = crypto.randomUUID()
    me.hash = await hashPassword(newPassword, me.salt)
    // A password change ends every other session of this user (a stolen token must not survive it).
    for (const [t, s] of Object.entries(db.sessions)) if (s.userId === me.id && t !== g.token) delete db.sessions[t]
    commit()
    return new HttpResponse(null, { status: 204 })
  }),
]
