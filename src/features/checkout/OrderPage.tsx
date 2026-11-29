import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CircleX, LoaderCircle, MailCheck, X } from 'lucide-react'
import { cartQuery } from '@/api/cart'
import { ApiError } from '@/api/client'
import { orderQuery } from '@/api/orders'
import { ErrorState } from '@/components/ErrorState'
import { Skeleton } from '@/components/ui/skeleton'
import { withUnit } from '@/lib/money'
import { shortAddress } from '@/lib/utils'
import { Lines, networkLabel } from './CheckoutPage'

const date = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })

// Everything here comes from the order snapshot, never from the live catalog or cart.
export function OrderPage({ orderId }: { orderId: string }) {
  const qc = useQueryClient()
  const { data: order, error, isPending, isFetching, refetch } = useQuery(orderQuery(orderId))
  const status = order?.status

  useEffect(() => {
    if (status === 'confirmed') void qc.invalidateQueries({ queryKey: cartQuery.queryKey }) // purchased lines left the cart
  }, [status, qc])

  return (
    <div className="mx-auto flex max-w-[502px] flex-col px-4 py-12">
      {isPending ? (
        <Skeleton className="h-[600px]" aria-label="Carregando pedido" />
      ) : error || !order ? (
        <ErrorState
          title={error instanceof ApiError && error.status === 404 ? 'Pedido não encontrado' : 'Não foi possível carregar o pedido'}
          message={error instanceof ApiError && error.status !== null ? error.message : 'Sem conexão. Tente novamente.'}
          onRetry={error instanceof ApiError && error.status === 404 ? undefined : () => void refetch()}
          retrying={isFetching}
        />
      ) : (
        <article aria-labelledby="order-title" className="relative flex flex-col border-b-8 border-primary bg-surface-card">
          <Link to="/" aria-label="Fechar e voltar ao início" className="absolute top-4 right-4 text-accent">
            <X className="size-5" />
          </Link>
          <header className="flex flex-col items-center gap-3 border-b border-primary px-6 pt-6 pb-6 text-center">
            {order.status === 'confirmed' ? (
              <MailCheck className="size-16 text-accent" aria-hidden="true" />
            ) : order.status === 'declined' ? (
              <CircleX className="size-16 text-destructive" aria-hidden="true" />
            ) : (
              <LoaderCircle className="size-16 animate-spin text-accent motion-reduce:animate-none" aria-hidden="true" />
            )}
            <h1 id="order-title" className="font-bold text-text-secondary" aria-live="polite">
              {order.status === 'confirmed' ? 'Seus NFTs agora estão na sua carteira' : order.status === 'declined' ? 'Pagamento recusado' : 'Aguardando confirmação do pagamento…'}
            </h1>
          </header>

          <dl className="grid grid-cols-2 gap-3 border-b border-primary px-6 py-3 text-xs sm:grid-cols-4 sm:divide-x sm:divide-primary [&>div]:sm:px-3">
            <div>
              <dt className="font-bold">ID da transação</dt>
              <dd className="text-text-secondary" title={order.txHash ?? undefined}>
                {order.txHash ? shortAddress(order.txHash) : '—'}
              </dd>
            </div>
            <div>
              <dt>Data</dt>
              <dd className="text-text-secondary">{date.format(new Date(order.createdAt))}</dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd className="text-text-secondary">{withUnit(order.quote.totalEth)}</dd>
            </div>
            <div>
              <dt className="font-bold">Carteira</dt>
              <dd className="text-text-secondary">{order.wallet.label}</dd>
            </div>
          </dl>

          <section aria-labelledby="details" className="flex flex-col gap-3 px-6 py-6 sm:px-10">
            <h2 id="details" className="text-sm font-bold">
              Detalhes da transação
            </h2>
            <Lines items={order.items} />
            <dl className="flex flex-col gap-2 border-b border-primary/40 pb-3 text-sm">
              {order.quote.discountEth !== '0' && (
                <div className="flex justify-between">
                  <dt>Desconto</dt>
                  <dd>(-) {withUnit(order.quote.discountEth)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>Taxa de rede</dt>
                <dd>{withUnit(order.quote.networkFeeEth)}</dd>
              </div>
              <div className="flex justify-between font-bold">
                <dt>Total</dt>
                <dd className="text-accent" data-testid="order-total">
                  {withUnit(order.quote.totalEth)}
                </dd>
              </div>
            </dl>

            {order.status === 'confirmed' && (
              <>
                <p className="text-center text-xs leading-5 text-text-secondary">
                  Transação confirmada na {networkLabel(order.network)}. A propriedade foi transferida para sua carteira conectada ({shortAddress(order.wallet.address)}) e
                  registrada na rede. Referência simulada.
                </p>
                <a
                  href={order.explorerUrl!}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="self-center rounded-[3px] bg-primary px-4 py-2.5 text-[15px] font-bold text-ink"
                >
                  Ver no explorador (simulado)
                </a>
              </>
            )}
            {order.status === 'declined' && (
              <>
                <p role="alert" className="text-center text-sm text-destructive">
                  {order.failureReason}
                </p>
                <Link to="/pagamento" className="self-center rounded-[3px] bg-primary px-4 py-2.5 text-[15px] font-bold text-ink">
                  Voltar ao pagamento
                </Link>
              </>
            )}
            {order.status === 'pending' && (
              <p className="text-center text-xs text-text-secondary">Você pode recarregar ou sair desta página: o pedido continua sendo processado e não será duplicado.</p>
            )}
          </section>
        </article>
      )}
    </div>
  )
}
