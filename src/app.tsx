import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { resetSession } from './api/auth'
import { isClientError, sessionEvents } from './api/client'
import { routeTree } from './routeTree.gen'

// Cache/retry policy (documented in ARCHITECTURE.md): 30s fresh window, one quick retry for network/5xx failures,
// never retry 4xx (the answer will not change), no refetch on window focus so skeletons do not flash on tab switches.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failures, error) => failures < 1 && !isClientError(error),
      retryDelay: 300,
    },
  },
})
const router = createRouter({ routeTree, context: { queryClient }, defaultPreload: 'intent' })

// A request made with a token was rejected: private cache belongs to a dead session, so drop it and resume after login.
sessionEvents.addEventListener('expired-quiet', () => resetSession(queryClient, null))
sessionEvents.addEventListener('expired', () => {
  resetSession(queryClient, null)
  const { pathname, href } = router.state.location
  if (pathname === '/login' || pathname === '/cadastro') return
  void router.navigate({ to: '/login', search: { redirect: href } })
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

export function mount(el: HTMLElement) {
  createRoot(el).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  )
}
