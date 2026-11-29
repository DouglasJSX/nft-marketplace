import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Outlet,
  notFoundComponent: () => (
    <main className="mx-auto max-w-xl p-8 text-center">
      <h1 className="text-2xl text-text-primary">Página não encontrada</h1>
      <Link to="/" className="mt-4 inline-block text-accent underline">
        Voltar ao início
      </Link>
    </main>
  ),
})
