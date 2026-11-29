import { createFileRoute } from '@tanstack/react-router'
import { requireUser } from '@/api/auth'
import { ProfilePage } from '@/features/profile/ProfilePage'

export const Route = createFileRoute('/perfil')({
  beforeLoad: ({ context, location }) => requireUser(context, location.href),
  component: ProfilePage,
})
