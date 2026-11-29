import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { safeRedirect, sessionQuery } from '@/api/auth'
import { SignupPage } from '@/features/auth/SignupPage'

export const Route = createFileRoute('/cadastro')({
  validateSearch: z.object({ redirect: z.string().transform(safeRedirect).optional().catch(undefined) }),
  beforeLoad: async ({ context, search }) => {
    if (await context.queryClient.ensureQueryData(sessionQuery)) throw redirect({ href: search.redirect ?? '/' })
  },
  component: SignupPage,
})
