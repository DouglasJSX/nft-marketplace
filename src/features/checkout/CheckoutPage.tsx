import { useEffect, useState, type FormEvent } from 'react'
import { useForm, useWatch, type Path, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import Big from 'big.js'
import { sessionQuery } from '@/api/auth'
import { cartQuery, useCart, type CartItem } from '@/api/cart'
import { ApiError } from '@/api/client'
import { NETWORKS } from '@/api/nfts'
import { buyerInput, connectWallet, orderQuery, useCreateOrder, type BuyerInput } from '@/api/orders'
import { SLOTS, walletsQuery, type Slot } from '@/api/wallets'
import { ErrorState } from '@/components/ErrorState'
import { Skeleton } from '@/components/ui/skeleton'
import { control, Labelled } from '@/features/wallets/WalletsPage'
import { formatEth, withUnit } from '@/lib/money'
import { nftImage } from '@/lib/nftImage'
import { shortAddress } from '@/lib/utils'

export const networkLabel = (id: string) => NETWORKS.find((n) => n.id === id)?.label ?? id
const message = (e: unknown) => (e instanceof ApiError ? (e.status === null ? 'Sem conexão. Tente novamente.' : e.message) : 'Algo deu errado.')
const btn = 'h-10 w-full rounded-[3px] bg-primary text-[15px] font-bold text-ink disabled:opacity-60 max-md:h-[60px] max-md:rounded-full'

// The form survives a session expiry: after signing in again the buyer lands back here with what they typed.
// Tagged with the user id so another account signing in on the same tab never sees it.
const DRAFT_KEY = 'gm:checkout-draft'
const readDraft = (uid: string | undefined): Partial<BuyerInput> => {
  try {
    const { uid: owner, ...draft } = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') as Partial<BuyerInput> & { uid?: string }
    return uid && owner === uid ? draft : {}
  } catch {
    return {}
  }
}
const writeDraft = (v: object | null, uid?: string) => {
  try {
    if (v && uid) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...v, uid }))
    else sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    /* storage blocked: no draft */
  }
}

// Shared with the receipt: the order snapshot has the same line shape as the cart.
export function Lines({ items }: { items: Omit<CartItem, 'available'>[] }) {
  return (
    <ul className="flex flex-col gap-3" aria-label="NFTs do pedido">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3 rounded-md bg-surface-card pr-3">
          <img src={nftImage(item.image, 480)} alt="" width={60} height={60} className="size-[60px] shrink-0 rounded-md object-cover" />
          <div className="flex min-w-0 flex-1 flex-col gap-1 leading-4">
            <p className="truncate font-bold">{item.name}</p>
            <p className="truncate text-xs text-secondary">ID do token: #{item.tokenId}</p>
          </div>
          <p className="text-xs text-text-secondary">(x {item.qty})</p>
          <p className="font-bold whitespace-nowrap text-accent">{withUnit(item.totalEth)}</p>
        </li>
      ))}
    </ul>
  )
}

export function CheckoutPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: user } = useQuery(sessionQuery)
  const { data: cart, error, isPending, isFetching, refetch } = useCart()
  const wallets = useQuery(walletsQuery)
  const form = useForm<BuyerInput>({
    resolver: zodResolver(buyerInput as never) as unknown as Resolver<BuyerInput>,
    defaultValues: { name: user?.username ?? '', email: user?.email ?? '', note: '', ...readDraft(user?.id) },
  })
  const { errors } = form.formState
  const slot = useWatch({ control: form.control, name: 'wallet' })
  // `reviewed` freezes the validated data and the total the buyer saw; null while editing.
  const [reviewed, setReviewed] = useState<{ values: BuyerInput; total: string } | null>(null)
  const [connected, setConnected] = useState<{ slot: Slot; address: string } | null>(null)
  const connect = useMutation({ mutationFn: connectWallet, onSuccess: (r, s) => setConnected({ slot: s, address: r.address }) })
  const create = useCreateOrder()

  useEffect(() => form.subscribe({ formState: { values: true }, callback: ({ values }) => writeDraft(values, user?.id) }), [form, user?.id])

  const quote = cart?.quote
  // The live quote moved away from what was reviewed (refetch, 409 from the API): the buyer must confirm again.
  const changed = Boolean(reviewed && quote && !new Big(quote.totalEth).eq(reviewed.total))
  const disconnected = reviewed !== null && connected?.slot !== reviewed.values.wallet

  const review = form.handleSubmit(async (values) => {
    const wallet = wallets.data?.[values.wallet]
    if (wallet && wallet.network !== values.network)
      return form.setError('network', { message: `A carteira ${wallet.label} está na rede ${networkLabel(wallet.network)}.` })
    if (connected?.slot !== values.wallet) return form.setError('wallet', { message: 'Conecte a carteira selecionada para continuar.' })
    const { data, isError } = await refetch() // revalidate price, stock, coupon and fees right before the review
    if (isError) return form.setError('root', { message: 'Não foi possível revalidar os valores. Tente novamente.' })
    if (data && !data.quote.issues.length) setReviewed({ values, total: data.quote.totalEth })
  })

  const confirm = (r: NonNullable<typeof reviewed>) =>
    create.mutate(
      { ...r.values, expectedTotalEth: r.total },
      {
        onSuccess: (order) => {
          writeDraft(null)
          qc.setQueryData(orderQuery(order.id).queryKey, order)
          void navigate({ to: '/pedidos/$orderId', params: { orderId: order.id } })
        },
        onError: (e) => {
          if (!(e instanceof ApiError)) return
          if (e.status === 409) void qc.invalidateQueries({ queryKey: cartQuery.queryKey }) // stale quote or stock: show the new values
          if (e.fields) {
            setReviewed(null)
            Object.entries(e.fields).forEach(([name, msg]) => form.setError(name as Path<BuyerInput>, { message: msg }))
          }
        },
      },
    )

  const submit = (e: FormEvent) => {
    if (!reviewed) return void review(e)
    e.preventDefault()
    if (!changed) return confirm(reviewed)
    create.reset()
    setReviewed({ ...reviewed, total: quote!.totalEth }) // accepts the new values; confirming is another click
  }

  const edit = () => {
    create.reset()
    setReviewed(null)
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-4 pb-12 md:px-6 md:pt-6 xl:px-0">
      <nav aria-label="Trilha" className="mb-6 text-[15px] font-bold">
        <Link to="/">Início</Link> /{' '}
        <Link to="/" hash="catalogo">
          Mercado
        </Link>{' '}
        / <h1 className="inline">Pagamento</h1>
      </nav>

      {isPending || wallets.isPending ? (
        <div aria-busy="true" aria-label="Carregando pagamento" className="flex flex-col gap-8 md:flex-row">
          <Skeleton className="h-[480px] flex-1" />
          <Skeleton className="h-[480px] md:w-[352px]" />
        </div>
      ) : error || wallets.error || !cart || !quote ? (
        <ErrorState
          title="Não foi possível carregar o pagamento"
          message={message(error ?? wallets.error)}
          onRetry={() => void Promise.all([refetch(), wallets.refetch()])}
          retrying={isFetching || wallets.isFetching}
        />
      ) : cart.items.length === 0 && reviewed && (create.isPending || (create.error instanceof ApiError && create.error.status === null)) ? (
        // The order went through while its answer was in flight or lost (a realtime event emptied the cart):
        // resending the same attempt reuses its Idempotency-Key, so the API hands back that order instead of a new one.
        <div className="mx-auto flex max-w-xl flex-col items-center gap-4 py-16 text-center">
          {create.isError ? (
            <>
              <p role="alert" className="text-text-primary">
                Não recebemos a resposta do pedido, e seu carrinho mudou: a compra pode ter sido concluída.
              </p>
              <button type="button" onClick={() => confirm(reviewed)} className="rounded-md bg-primary px-4 py-2 font-bold text-ink">
                Recuperar pedido
              </button>
              <Link to="/" className="text-sm text-accent underline">
                Voltar ao início
              </Link>
            </>
          ) : (
            <p role="status">Enviando pedido…</p>
          )}
        </div>
      ) : cart.items.length === 0 ? (
        <div className="mx-auto flex max-w-xl flex-col items-center gap-4 py-16 text-center">
          <h2 className="text-2xl font-bold text-text-primary">Seu carrinho está vazio</h2>
          <Link to="/" hash="catalogo" className="rounded-md bg-primary px-4 py-2 font-bold text-ink">
            Explorar o mercado
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate aria-label="Pagamento" className="flex flex-col gap-10 md:flex-row md:justify-between">
          <section aria-labelledby="buyer-title" className="flex min-w-0 flex-1 flex-col gap-6 md:max-w-[664px]">
            <h2 id="buyer-title" className="text-[17px] font-bold">
              {reviewed ? 'Revise seu pedido' : 'Perfil do colecionador'}
            </h2>
            {reviewed ? (
              <div className="flex flex-col gap-4">
                <dl className="grid gap-4 text-[15px] md:grid-cols-2">
                  {[
                    ['Nome de exibição', reviewed.values.name],
                    ['E-mail', reviewed.values.email],
                    ['Carteira', `${wallets.data[reviewed.values.wallet]?.label} · ${shortAddress(wallets.data[reviewed.values.wallet]?.address ?? '')}`],
                    ['Rede', networkLabel(reviewed.values.network)],
                    ...(reviewed.values.note ? [['Observação', reviewed.values.note]] : []),
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-text-secondary">{k}</dt>
                      <dd className="break-all">{v}</dd>
                    </div>
                  ))}
                </dl>
                <button type="button" onClick={edit} disabled={create.isPending} className="self-start text-[15px] font-bold text-accent underline">
                  Editar dados
                </button>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                <Labelled label="Nome de exibição" error={errors.name?.message}>
                  {(p) => <input {...p} autoComplete="name" className={control} {...form.register('name')} />}
                </Labelled>
                <Labelled label="E-mail" error={errors.email?.message}>
                  {(p) => <input {...p} type="email" autoComplete="email" className={control} {...form.register('email')} />}
                </Labelled>
                <Labelled label="Rede" error={errors.network?.message}>
                  {(p) => (
                    <select {...p} className={control} {...form.register('network')}>
                      <option value="">Selecione uma rede</option>
                      {NETWORKS.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.label}
                        </option>
                      ))}
                    </select>
                  )}
                </Labelled>
                <div className="flex flex-col gap-1 md:col-span-2">
                  <label htmlFor="note" className="text-[15px] text-foreground">
                    Observação do colecionador (opcional)
                  </label>
                  <textarea
                    id="note"
                    rows={5}
                    className={`${control} h-auto py-2`}
                    aria-invalid={errors.note ? true : undefined}
                    aria-describedby={errors.note ? 'note-err' : undefined}
                    {...form.register('note')}
                  />
                  {errors.note && (
                    <p id="note-err" role="alert" className="text-xs text-destructive">
                      {errors.note.message}
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>

          <aside aria-label="Resumo do pedido" className="flex flex-col gap-4 md:w-[352px] md:shrink-0">
            <h2 className="text-[17px] font-bold">Seus NFTs</h2>
            <Lines items={cart.items} />
            <Link to="/carrinho" className="text-center text-sm">
              Tem um código promocional? <span className="text-accent underline">Aplique aqui</span>
            </Link>
            <dl className="flex flex-col gap-3 text-[15px]">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{withUnit(quote.subtotalEth)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>{quote.coupon ? 'Desconto do cupom' : 'Desconto do lançamento'}</dt>
                <dd>(-) {formatEth(quote.discountEth)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Taxa de rede</dt>
                <dd>{withUnit(quote.networkFeeEth)}</dd>
              </div>
              <div className="flex justify-between border-t border-primary/40 pt-3 font-bold">
                <dt>Total</dt>
                <dd className="text-lg leading-4 text-accent" data-testid="checkout-total">
                  {withUnit(quote.totalEth)}
                </dd>
              </div>
            </dl>

            <fieldset disabled={Boolean(reviewed)} className="flex flex-col gap-3" aria-describedby={errors.wallet || connect.isError ? 'wallet-err' : undefined}>
              <legend className="mb-3 w-full text-center text-[17px] font-bold">Carteira e rede</legend>
              {SLOTS.map((s) => {
                const w = wallets.data[s]
                if (!w) return null
                return (
                  <label key={s} className="flex cursor-pointer items-center gap-3 rounded-[3px] border border-border p-3 text-sm has-checked:border-primary">
                    <input
                      type="radio"
                      value={s}
                      className="size-4 accent-primary"
                      {...form.register('wallet', {
                        onChange: () => {
                          connect.reset()
                          form.setValue('network', w.network) // a wallet lives on one network: preselect it
                        },
                      })}
                    />
                    <span className="min-w-0">
                      {w.label} · {networkLabel(w.network)}
                      <span className="block text-xs text-text-secondary">{shortAddress(w.address)}</span>
                    </span>
                  </label>
                )
              })}
              {!wallets.data.primary && !wallets.data.secondary && (
                <p className="text-sm text-text-secondary">
                  Você ainda não tem carteiras.{' '}
                  <Link to="/carteiras" className="text-accent underline">
                    Cadastre uma carteira
                  </Link>{' '}
                  para pagar.
                </p>
              )}
              {slot &&
                (connected?.slot === slot ? (
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span role="status">Conectada: {shortAddress(connected.address)}</span>
                    <button type="button" onClick={() => setConnected(null)} className="font-bold text-accent underline">
                      Desconectar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      form.clearErrors('wallet')
                      connect.mutate(slot)
                    }}
                    disabled={connect.isPending}
                    className="h-10 rounded-[3px] border border-primary text-sm font-bold text-accent disabled:opacity-60"
                  >
                    {connect.isPending ? 'Conectando…' : 'Conectar carteira'}
                  </button>
                ))}
              {(errors.wallet || connect.isError) && (
                <p id="wallet-err" role="alert" className="text-xs text-destructive">
                  {errors.wallet?.message ?? message(connect.error)}
                </p>
              )}
            </fieldset>
            {/* The fieldset is disabled during review, so "Desconectar" stays reachable here. */}
            {reviewed &&
              (disconnected ? (
                <p role="alert" className="text-xs text-destructive">
                  A carteira foi desconectada.{' '}
                  <button type="button" onClick={edit} className="underline">
                    Voltar e conectar
                  </button>
                </p>
              ) : (
                <button type="button" onClick={() => setConnected(null)} disabled={create.isPending} className="text-sm font-bold text-accent underline">
                  Desconectar carteira
                </button>
              ))}

            {errors.root && (
              <p role="alert" className="text-sm text-destructive">
                {errors.root.message}
              </p>
            )}
            {changed && (
              <p role="alert" className="text-sm text-accent">
                Os valores mudaram desde a revisão: o total agora é {withUnit(quote.totalEth)}. Confira e confirme novamente.
              </p>
            )}
            {create.isError && !changed && (
              <p role="alert" className="text-sm text-destructive">
                {create.error instanceof ApiError && create.error.status === null
                  ? 'Não recebemos a resposta do pedido. Tente novamente: a mesma tentativa será recuperada, sem compra duplicada.'
                  : message(create.error)}
              </p>
            )}
            {quote.issues.length > 0 && (
              <p role="alert" className="text-sm text-destructive">
                Algum item ficou indisponível.{' '}
                <Link to="/carrinho" className="underline">
                  Revise o carrinho
                </Link>
                .
              </p>
            )}
            <button type="submit" disabled={quote.issues.length > 0 || create.isPending || isFetching || disconnected} className={btn}>
              {!reviewed ? 'Revisar pedido' : changed ? 'Aceitar novos valores' : create.isPending ? 'Enviando pedido…' : 'Confirmar compra'}
            </button>
          </aside>
        </form>
      )}
    </div>
  )
}
