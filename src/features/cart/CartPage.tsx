import { useState, type FormEvent } from 'react'
import { Link, useRouter } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, Minus, Plus, Trash2 } from 'lucide-react'
import { sessionQuery } from '@/api/auth'
import { cartApi, useCart, useCartAction, type Cart, type CartItem } from '@/api/cart'
import { ApiError } from '@/api/client'
import { nftListQuery } from '@/api/nfts'
import { ErrorState } from '@/components/ErrorState'
import { Skeleton } from '@/components/ui/skeleton'
import { NftCard, NftCardSkeleton } from '@/features/catalog/NftCard'
import { formatEth, withUnit } from '@/lib/money'
import { nftImage } from '@/lib/nftImage'

const COLS = 'md:grid-cols-[minmax(0,1fr)_90px_100px_100px_24px] md:gap-4'
const stepBtn = 'flex h-[30px] w-5 items-center justify-center rounded-full border border-ink bg-primary text-ink shadow-[0_4px_6px_rgba(20,13,10,0.15)] disabled:opacity-40'

const message = (e: unknown) => (e instanceof ApiError ? (e.status === null ? 'Sem conexão. Tente novamente.' : e.message) : 'Algo deu errado.')

function Row({ item, issue, busy, onQty, onRemove }: { item: CartItem; issue?: Cart['quote']['issues'][number]; busy: boolean; onQty: (qty: number) => void; onRemove: () => void }) {
  return (
    <li className="rounded-2xl bg-surface-card md:rounded-none">
      <div className={`flex items-center gap-3 pr-3 md:grid md:h-[70px] md:items-center md:pr-6 ${COLS}`}>
        <div className="flex min-w-0 items-center gap-4">
          <img src={nftImage(item.image, 480)} alt="" width={70} height={70} className="size-[100px] shrink-0 rounded-l-2xl object-cover md:size-[70px] md:rounded-md" />
          <div className="flex min-w-0 flex-col gap-1.5 leading-4">
            <Link to="/nfts/$nftId" params={{ nftId: item.nftId }} className="truncate font-bold">
              {item.name}
            </Link>
            <p className="truncate text-sm text-secondary">
              <span className="max-md:hidden">ID do token: #{item.tokenId} · </span>Edição: {item.editionLabel}
            </p>
            <p className="text-lg font-bold text-accent md:hidden">{withUnit(item.totalEth)}</p>
          </div>
        </div>
        <p className="font-bold text-text-secondary max-md:hidden">{withUnit(item.priceEth)}</p>
        <div className="ml-auto flex items-center gap-3" role="group" aria-label={`Quantidade de ${item.name}`}>
          <button type="button" className={stepBtn} aria-label={`Diminuir quantidade de ${item.name}`} disabled={busy || item.qty <= 1} onClick={() => onQty(item.qty - 1)}>
            <Minus className="size-3.5" aria-hidden="true" />
          </button>
          <output aria-live="polite" className="min-w-4 text-center text-[17px]">
            {item.qty}
          </output>
          <button type="button" className={stepBtn} aria-label={`Aumentar quantidade de ${item.name}`} disabled={busy || item.qty >= item.available} onClick={() => onQty(item.qty + 1)}>
            <Plus className="size-3.5" aria-hidden="true" />
          </button>
        </div>
        <p className="font-bold text-accent max-md:hidden">{withUnit(item.totalEth)}</p>
        <button type="button" aria-label={`Remover ${item.name}`} disabled={busy} onClick={onRemove} className="text-text-secondary disabled:opacity-40">
          <Trash2 className="size-5" aria-hidden="true" />
        </button>
      </div>
      {issue && (
        <p role="alert" className="px-4 pb-3 text-sm text-red-400">
          {issue.code === 'unavailable' ? 'Esta edição esgotou. Remova o item para continuar.' : `Só há ${item.available} ${item.available === 1 ? 'unidade disponível' : 'unidades disponíveis'}. Ajuste a quantidade.`}
        </p>
      )}
    </li>
  )
}

function Coupon({ cart }: { cart: Cart }) {
  const [code, setCode] = useState('')
  const apply = useCartAction(cartApi.applyCoupon)
  const clear = useCartAction(cartApi.removeCoupon)
  const { coupon } = cart.quote
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (code.trim()) apply.mutate(code.trim(), { onSuccess: () => setCode('') })
  }
  return (
    <div className="flex flex-col gap-2">
      <p className={coupon ? 'text-sm font-bold' : 'sr-only'}>Código promocional</p>
      {coupon ? (
        <div className="flex items-center justify-between gap-2 rounded-[3px] border border-primary px-2 py-2 text-xs">
          <span role="status">{coupon.label} aplicado</span>
          <button type="button" onClick={() => clear.mutate(undefined)} disabled={clear.isPending} className="font-bold text-accent underline">
            Remover cupom
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex h-10 rounded-[3px] border border-primary max-md:rounded-full">
          <label htmlFor="promo" className="sr-only">
            Código promocional
          </label>
          <input
            id="promo"
            value={code}
            onChange={(e) => {
              setCode(e.target.value)
              apply.reset()
            }}
            placeholder="Digite o código promocional..."
            autoComplete="off"
            aria-invalid={apply.isError}
            aria-describedby={apply.isError ? 'promo-error' : undefined}
            className="min-w-0 flex-1 bg-transparent px-2 text-xs placeholder:text-secondary max-md:px-4"
          />
          <button type="submit" disabled={apply.isPending} className="w-[102px] rounded-r-[3px] bg-primary text-[15px] font-bold text-ink disabled:opacity-60 max-md:rounded-full">
            Aplicar
          </button>
        </form>
      )}
      {apply.isError && (
        <p id="promo-error" role="alert" className="text-xs text-red-400">
          {message(apply.error)}
        </p>
      )}
      {clear.isError && (
        <p role="alert" className="text-xs text-red-400">
          {message(clear.error)}
        </p>
      )}
    </div>
  )
}

function Summary({ cart }: { cart: Cart }) {
  const router = useRouter()
  const { data: user } = useQuery(sessionQuery)
  const { quote } = cart
  const row = 'flex items-start justify-between gap-2'
  return (
    <aside aria-label="Resumo da carteira" className="flex flex-col gap-6 max-md:rounded-t-[40px] max-md:bg-surface-card max-md:p-6 md:w-[332px] md:shrink-0">
      <div className="flex flex-col gap-3 max-md:hidden">
        <h2 className="text-lg leading-4 font-bold">Resumo da carteira</h2>
        <hr className="border-primary/40" />
      </div>
      <Coupon cart={cart} />
      <dl className="flex flex-col gap-3 text-[15px]">
        <div className={row}>
          <dt>Subtotal</dt>
          <dd className="text-lg leading-4">{withUnit(quote.subtotalEth)}</dd>
        </div>
        <div className={row}>
          <dt>{quote.coupon ? 'Desconto do cupom' : 'Desconto do lançamento'}</dt>
          <dd>(-) {formatEth(quote.discountEth)}</dd>
        </div>
        <div className="flex flex-col items-end gap-3">
          <div className={`${row} w-full`}>
            <dt>Taxa de rede</dt>
            <dd className="text-lg leading-4">{withUnit(quote.networkFeeEth)}</dd>
          </div>
          <p className="text-xs leading-4 text-accent">Taxa estimada</p>
        </div>
        <div className={`${row} font-bold`}>
          <dt>Total</dt>
          <dd className="text-lg leading-4 text-accent" data-testid="cart-total">
            {withUnit(quote.totalEth)}
          </dd>
        </div>
      </dl>
      <div className="flex flex-col items-center gap-3">
        {/* Payment arrives in F6: a visitor is asked to sign in first (checkout needs an account), a member sees it disabled. */}
        <button
          type="button"
          disabled={quote.issues.length > 0 || Boolean(user)}
          title={user ? 'Pagamento disponível em breve' : undefined}
          onClick={() => void router.navigate({ to: '/login', search: { redirect: '/carrinho' } })}
          className="h-10 w-full rounded-[3px] bg-primary text-[15px] font-bold text-ink disabled:opacity-60 max-md:h-[60px] max-md:rounded-full max-md:text-base"
        >
          Conectar e finalizar
        </button>
        {quote.issues.length > 0 && <p className="text-center text-xs text-red-400">Resolva os itens indisponíveis para continuar.</p>}
        <Link to="/" hash="catalogo" className="text-[15px] text-accent max-md:hidden">
          Continuar explorando
        </Link>
      </div>
    </aside>
  )
}

function CartSkeleton() {
  return (
    <div aria-busy="true" aria-label="Carregando carrinho" className="flex flex-col gap-8 md:flex-row md:justify-between">
      <div className="flex flex-1 flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[100px] md:h-[70px]" />
        ))}
      </div>
      <Skeleton className="h-[420px] md:w-[332px]" />
    </div>
  )
}

function Related() {
  const { data, isPending } = useQuery(nftListQuery({ pageSize: 5, sort: 'recent' }))
  return (
    <section aria-labelledby="also" className="mt-24 flex flex-col gap-8 max-md:hidden">
      <h2 id="also" className="border-b border-primary/40 pb-3 text-[17px] leading-4 font-bold text-accent">
        Colecionadores também viram
      </h2>
      <div className="grid grid-cols-5 gap-6">
        {isPending ? Array.from({ length: 5 }, (_, i) => <NftCardSkeleton key={i} />) : data?.items.map((n) => <NftCard key={n.id} nft={n} />)}
      </div>
    </section>
  )
}

export function CartPage() {
  const { data: cart, error, isPending, isFetching, refetch } = useCart()
  const router = useRouter()
  const setQty = useCartAction(cartApi.setQty)
  const remove = useCartAction(cartApi.remove)
  const busy = setQty.isPending || remove.isPending
  const failure = setQty.error ?? remove.error
  const round = 'flex size-9 items-center justify-center rounded-full border border-border-soft bg-surface-card text-accent'

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-4 pb-12 md:px-6 md:pt-6 xl:px-0">
      <div className="relative mb-4 flex items-center justify-center md:hidden">
        <button type="button" onClick={() => router.history.back()} aria-label="Voltar" className={`${round} absolute left-0`}>
          <ChevronLeft />
        </button>
        <h1 className="text-xl font-bold">Carrinho de NFTs</h1>
      </div>
      <nav aria-label="Trilha" className="mb-3 hidden text-[15px] font-bold md:block">
        <Link to="/">Início</Link> /{' '}
        <Link to="/" hash="catalogo">
          Mercado
        </Link>{' '}
        / <h1 className="inline">Carrinho</h1>
      </nav>

      {isPending ? (
        <CartSkeleton />
      ) : error || !cart ? (
        <ErrorState title="Não foi possível carregar o carrinho" message={message(error)} onRetry={() => void refetch()} retrying={isFetching} />
      ) : cart.items.length === 0 ? (
        <div className="mx-auto flex max-w-xl flex-col items-center gap-4 py-16 text-center">
          <h2 className="text-2xl font-bold text-text-primary">Seu carrinho está vazio</h2>
          <p className="text-text-secondary">Explore o mercado e adicione NFTs para continuar.</p>
          <Link to="/" hash="catalogo" className="rounded-md bg-primary px-4 py-2 font-bold text-ink">
            Explorar o mercado
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6 max-md:-mx-4 md:flex-row md:justify-between md:gap-10">
          <div className="flex min-w-0 flex-1 flex-col gap-3 max-md:px-4">
            <div className={`hidden pr-6 font-bold md:grid ${COLS}`} aria-hidden="true">
              <span>NFTs</span>
              <span className="font-medium">Preço</span>
              <span>Edições</span>
              <span className="font-medium">Total</span>
              <span />
            </div>
            <hr className="hidden border-primary/40 md:block" />
            {failure && (
              <p role="alert" className="text-sm text-red-400">
                {message(failure)}
              </p>
            )}
            <ul className="flex flex-col gap-3" aria-label="Itens do carrinho">
              {cart.items.map((item) => (
                <Row
                  key={item.id}
                  item={item}
                  issue={cart.quote.issues.find((i) => i.itemId === item.id)}
                  busy={busy}
                  onQty={(qty) => {
                    remove.reset() // one banner at a time: a new action clears the previous failure
                    setQty.mutate({ id: item.id, qty })
                  }}
                  onRemove={() => {
                    setQty.reset()
                    remove.mutate(item.id)
                  }}
                />
              ))}
            </ul>
          </div>
          <Summary cart={cart} />
        </div>
      )}
      {cart && cart.items.length > 0 && <Related />}
    </div>
  )
}
