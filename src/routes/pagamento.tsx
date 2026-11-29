import { createFileRoute } from '@tanstack/react-router'
import { requireUser } from '@/api/auth'
import { CheckoutPage } from '@/features/checkout/CheckoutPage'

export const Route = createFileRoute('/pagamento')({
  beforeLoad: ({ context, location }) => requireUser(context, location.href),
  component: CheckoutPage,
})
