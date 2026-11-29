import { createFileRoute } from '@tanstack/react-router'
import { requireUser } from '@/api/auth'
import { WalletsPage } from '@/features/wallets/WalletsPage'

export const Route = createFileRoute('/carteiras')({
  beforeLoad: ({ context, location }) => requireUser(context, location.href),
  component: WalletsPage,
})
