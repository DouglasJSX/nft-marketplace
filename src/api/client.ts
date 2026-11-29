import axios, { isAxiosError } from 'axios'

export const api = axios.create({
  baseURL: '/api',
  timeout: 10_000,
  // `a=1&a=2` instead of Axios' default `a[]=1`: the same shape the URL and the mock handlers use.
  paramsSerializer: { indexes: null },
})

export type ApiErrorBody = { error: { code: string; message: string } }

export class ApiError extends Error {
  constructor(
    readonly status: number | null, // null = no response (offline, timeout, aborted)
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

// Single place that turns transport failures into the typed error the UI and the retry policy understand.
api.interceptors.response.use(undefined, (error: unknown) => {
  if (!isAxiosError(error) || axios.isCancel(error)) throw error
  const body = error.response?.data as Partial<ApiErrorBody> | undefined
  throw new ApiError(
    error.response?.status ?? null,
    body?.error?.code ?? (error.code === 'ECONNABORTED' ? 'timeout' : 'network'),
    body?.error?.message ?? 'Não foi possível falar com o servidor.',
  )
})

export const isClientError = (error: unknown) =>
  error instanceof ApiError && error.status !== null && error.status >= 400 && error.status < 500
