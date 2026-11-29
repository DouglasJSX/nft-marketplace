import { http, HttpResponse } from 'msw'
import { loginInput, registerInput } from '@/api/auth'
import { createUser, db, type StoredUser, commit, expireAllSessions, hashPassword, openSession, userFromToken } from './db'
import { simulate } from './scenario'

export const fail = (status: number, code: string, message: string, fields?: Record<string, string>) =>
  HttpResponse.json({ error: { code, message, fields } }, { status })

export const publicUser = (u: StoredUser) => ({ id: u.id, username: u.username, email: u.email, displayName: u.displayName ?? u.username, avatar: u.avatar ?? null })

const fieldErrors = (issues: { path: PropertyKey[]; message: string }[]) =>
  Object.fromEntries(issues.map((i) => [String(i.path[0]), i.message]))

export const authHandlers = [
  http.post('/api/auth/register', async ({ request }) => {
    const blocked = await simulate()
    if (blocked) return blocked
    const parsed = registerInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(422, 'validation', 'Dados inválidos.', fieldErrors(parsed.error.issues))
    const { username, email, password } = parsed.data
    if (db.users.some((u) => u.email === email.toLowerCase()))
      return fail(409, 'email_taken', 'Este e-mail já está cadastrado.', { email: 'Este e-mail já está cadastrado.' })
    if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase()))
      return fail(409, 'username_taken', 'Este nome de usuário já existe.', { username: 'Este nome de usuário já existe.' })
    const user = await createUser(username, email, password)
    return HttpResponse.json({ token: openSession(user.id), user: publicUser(user) }, { status: 201 })
  }),

  http.post('/api/auth/login', async ({ request }) => {
    const blocked = await simulate()
    if (blocked) return blocked
    const parsed = loginInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(422, 'validation', 'Dados inválidos.', fieldErrors(parsed.error.issues))
    const user = db.users.find((u) => u.email === parsed.data.email.toLowerCase())
    // Same answer for unknown e-mail and wrong password: do not reveal which accounts exist.
    if (!user || (await hashPassword(parsed.data.password, user.salt)) !== user.hash)
      return fail(401, 'invalid_credentials', 'E-mail ou senha incorretos.')
    return HttpResponse.json({ token: openSession(user.id), user: publicUser(user) })
  }),

  http.get('/api/auth/session', async ({ request }) => {
    const blocked = await simulate()
    if (blocked) return blocked
    const found = userFromToken(request.headers.get('Authorization'))
    if (!found?.user) return fail(401, 'session_expired', 'Sua sessão expirou. Entre novamente.')
    return HttpResponse.json(publicUser(found.user))
  }),

  http.post('/api/auth/logout', ({ request }) => {
    const found = userFromToken(request.headers.get('Authorization'))
    if (found) {
      delete db.sessions[found.token]
      commit()
    }
    return new HttpResponse(null, { status: 204 })
  }),

  http.post('/__mock/expire-session', () => {
    expireAllSessions()
    return HttpResponse.json({ ok: true })
  }),
]
