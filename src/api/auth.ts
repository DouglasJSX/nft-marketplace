import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { mergeGuestCart } from './cart'
import { api, getToken, setToken } from './client'

export const userSchema = z.object({ id: z.string(), username: z.string(), email: z.string(), displayName: z.string(), avatar: z.string().nullable() })
export type User = z.infer<typeof userSchema>
const authSchema = z.object({ token: z.string(), user: userSchema })

// Shared by the forms and the mock API, so the client and the "server" reject the same inputs.
export const loginInput = z.object({
  email: z.email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe sua senha.'),
})
export const registerInput = z.object({
  username: z.string().trim().min(3, 'Use ao menos 3 caracteres.').max(24, 'Use no máximo 24 caracteres.'),
  email: z.email('Informe um e-mail válido.'),
  password: z.string().min(8, 'Use ao menos 8 caracteres.'),
})
export type LoginInput = z.infer<typeof loginInput>
export type RegisterInput = z.infer<typeof registerInput>

const open = async (path: string, body: unknown) => {
  const { token, user } = authSchema.parse((await api.post(path, body)).data)
  setToken(token)
  await mergeGuestCart()
  return user
}
export const login = (input: LoginInput) => open('/auth/login', input)
export const register = (input: RegisterInput) => open('/auth/register', input)
export const logout = async () => {
  // Local sign-out must succeed even if the server is unreachable or the token already expired.
  await api.post('/auth/logout').catch(() => {})
  setToken(null)
}

// No token = signed out, without a request. A rejected token resolves to null through the 401 handler in client.ts.
export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: async ({ signal }): Promise<User | null> => {
    if (!getToken()) return null
    try {
      return userSchema.parse((await api.get('/auth/session', { signal })).data)
    } catch (e) {
      if (e instanceof Error && 'status' in e && e.status === 401) return null
      throw e
    }
  },
  staleTime: Infinity, // changed only by login/logout/expiry, which set or clear it explicitly
  retry: false,
})

// Only same-origin paths: a `redirect` like `//evil.com` or `https://…` would be an open redirect.
export const safeRedirect = (value: unknown) =>
  typeof value === 'string' && /^\/(?![/\\])/.test(value) ? value : undefined

// beforeLoad guard for private routes (used by the slices that follow).
export async function requireUser(ctx: { queryClient: QueryClient }, href: string) {
  const user = await ctx.queryClient.ensureQueryData(sessionQuery)
  if (!user) throw redirect({ to: '/login', search: { redirect: href } })
  return user
}

// The catalog is public (same for everyone), so its cache and mounted observers stay; everything else is per-user.
const PUBLIC_KEYS = [sessionQuery.queryKey[0], 'nfts']

// New session state (a user, or null when signed out): drop everything cached for the previous user, keep the session
// entry alive so mounted observers (the header) switch over instead of holding on to a removed query.
export function resetSession(qc: QueryClient, user: User | null) {
  qc.removeQueries({ predicate: (q) => !PUBLIC_KEYS.includes(q.queryKey[0] as string) })
  qc.setQueryData(sessionQuery.queryKey, user)
}
