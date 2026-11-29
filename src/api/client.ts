import axios, { isAxiosError } from 'axios'

export const api = axios.create({
  baseURL: '/api',
  timeout: 10_000,
  // `a=1&a=2` instead of Axios' default `a[]=1`: the same shape the URL and the mock handlers use.
  paramsSerializer: { indexes: null },
})

export type ApiErrorBody = { error: { code: string; message: string; fields?: Record<string, string> } }

const TOKEN_KEY = 'gm:session'
export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}
export const setToken = (token: string | null) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage blocked: the session lasts only until the next refresh */
  }
}

// Fired when a request made WITH a token is rejected with 401; app.tsx clears private cache and sends the user to /login.
export const sessionEvents = new EventTarget()

export class ApiError extends Error {
  constructor(
    readonly status: number | null, // null = no response (offline, timeout, aborted)
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message)
  }
}

// Visitors keep a cart under this id until they sign in and it is merged into their account.
const CART_KEY = 'gm:cart-id'
let memoryCartId: string | undefined
const getCartId = () => {
  try {
    let id = localStorage.getItem(CART_KEY)
    if (!id) localStorage.setItem(CART_KEY, (id = crypto.randomUUID()))
    return id
  } catch {
    return (memoryCartId ??= crypto.randomUUID()) // storage blocked: the visitor cart lasts for this page load
  }
}

api.interceptors.request.use((config) => {
  const token = getToken()
  config.headers.set('X-Cart-Id', getCartId())
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  return config
})

// Single place that turns transport failures into the typed error the UI and the retry policy understand.
api.interceptors.response.use(undefined, (error: unknown) => {
  if (!isAxiosError(error) || axios.isCancel(error)) throw error
  const body = error.response?.data as Partial<ApiErrorBody> | undefined
  // Wrong credentials are also 401, but they carry no token: only an expired/invalid session triggers the global reset.
  // A late 401 for an old token must not wipe a session created after it was sent.
  if (error.response?.status === 401 && error.config?.headers?.get('Authorization') === `Bearer ${getToken()}`) {
    setToken(null)
    // The boot-time session probe just resolves to "signed out"; only a real action interrupts the user.
    // The header's cart badge also reads on public pages: there the session just ends quietly, without a redirect.
    const quiet = error.config.url === '/cart' && error.config.method === 'get'
    if (error.config.url !== '/auth/session') sessionEvents.dispatchEvent(new Event(quiet ? 'expired-quiet' : 'expired'))
  }
  throw new ApiError(
    error.response?.status ?? null,
    body?.error?.code ?? (error.code === 'ECONNABORTED' ? 'timeout' : 'network'),
    body?.error?.message ?? 'Não foi possível falar com o servidor.',
    body?.error?.fields,
  )
})

export const isClientError = (error: unknown) =>
  error instanceof ApiError && error.status !== null && error.status >= 400 && error.status < 500
