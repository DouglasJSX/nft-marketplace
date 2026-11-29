import { createFileRoute } from '@tanstack/react-router'
import { requireUser } from '@/api/auth'
import { OrderPage } from '@/features/checkout/OrderPage'

export const Route = createFileRoute('/pedidos/$orderId')({
  beforeLoad: ({ context, location }) => requireUser(context, location.href),
  component: function Order() {
    const { orderId } = Route.useParams()
    return <OrderPage key={orderId} orderId={orderId} />
  },
})
