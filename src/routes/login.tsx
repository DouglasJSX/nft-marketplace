import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { safeRedirect, sessionQuery } from '@/api/auth'
import { LoginPage } from '@/features/auth/LoginPage'

export const Route = createFileRoute('/login')({
  validateSearch: z.object({ redirect: z.string().transform(safeRedirect).optional().catch(undefined) }),
  // Already signed in: skip the form and go where the user was heading.
  beforeLoad: async ({ context, search }) => {
    if (await context.queryClient.ensureQueryData(sessionQuery)) throw redirect({ href: search.redirect ?? '/' })
  },
  component: LoginPage,
})
