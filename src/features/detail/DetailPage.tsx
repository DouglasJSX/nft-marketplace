import { useEffect, useState } from 'react'
import { getRouteApi, Link, useCanGoBack, useRouter } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ShoppingCart, Star } from 'lucide-react'
import linkedin from '@/assets/icons/linkedin.svg'
import message from '@/assets/icons/message.svg'
import minus from '@/assets/icons/minus.svg'
import plus from '@/assets/icons/plus.svg'
import starFull from '@/assets/icons/star.svg'
import starEmpty from '@/assets/icons/star-empty.svg'
import twitter from '@/assets/icons/twitter.svg'
import zoom from '@/assets/icons/zoom.svg'
import { cartApi, useCartAction } from '@/api/cart'
import { ApiError } from '@/api/client'
import { CATEGORIES, NETWORKS, nftDetailQuery, nftListQuery, type Nft } from '@/api/nfts'
import { ErrorState } from '@/components/ErrorState'
import { Skeleton } from '@/components/ui/skeleton'
import { NftCard, NftCardSkeleton } from '@/features/catalog/NftCard'
import { FavoriteButton } from './FavoriteButton'
import { withUnit } from '@/lib/money'
import { nftImage, nftSrcSet } from '@/lib/nftImage'
import { rovingKeys } from '@/lib/roving'
import { cn } from '@/lib/utils'

const route = getRouteApi('/nfts/$nftId')

// Only one artwork per NFT exists in the design assets, so the gallery offers different framings of it.
const VIEWS = [
  { label: 'Visão geral', cls: '' },
  { label: 'Detalhe do rosto', cls: 'scale-[1.8] origin-[50%_25%]' },
  { label: 'Detalhe do traje', cls: 'scale-[1.7] origin-[50%_95%]' },
  { label: 'Detalhe lateral', cls: 'scale-[1.8] origin-[10%_40%]' },
] as const

function Stars({ rating }: { rating: number }) {
  const full = Math.round(rating)
  return (
    <span className="flex gap-1" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <img key={i} src={i < full ? starFull : starEmpty} alt="" className="size-[15px]" />
      ))}
    </span>
  )
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Carregando NFT" className="flex flex-col gap-8 md:min-h-[1390px] md:flex-row md:items-start">
      <Skeleton className="aspect-square w-full md:w-[573px] md:max-w-[55%]" />
      <div className="flex flex-1 flex-col gap-4">
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-24" />
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-12" />
      </div>
    </div>
  )
}

function Related({ nft }: { nft: Nft }) {
  const { data, isPending } = useQuery(nftListQuery({ collection: nft.collection, exclude: nft.id, pageSize: 5 }))
  if (!isPending && !data?.items.length) return null
  return (
    <section aria-labelledby="related" className="mt-16 flex flex-col gap-8">
      <h2 id="related" className="border-b border-primary/40 pb-3 text-[17px] leading-4 font-bold text-accent">
        Mais desta coleção
      </h2>
      <div className="-mx-4 flex gap-6 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0">
        {isPending
          ? Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="w-40 shrink-0 md:w-auto">
                <NftCardSkeleton />
              </div>
            ))
          : data?.items.map((n) => (
              <div key={n.id} className="w-40 shrink-0 md:w-auto">
                <NftCard nft={n} />
              </div>
            ))}
      </div>
    </section>
  )
}

function Content({ nft }: { nft: Nft }) {
  const firstAvailable = nft.editions.find((e) => e.available > 0)
  const [editionId, setEditionId] = useState((firstAvailable ?? nft.editions[0])?.id)
  const [qty, setQty] = useState(1)
  const [view, setView] = useState(0)
  const [tab, setTab] = useState<'details' | 'reviews'>('details')
  const router = useRouter()
  const add = useCartAction(cartApi.add)
  const edition = nft.editions.find((e) => e.id === editionId)
  const addToCart = (open: boolean) =>
    editionId && add.mutate({ nftId: nft.id, editionId, qty }, { onSuccess: () => open && void router.navigate({ to: '/carrinho' }) })
  const max = edition?.available ?? 0
  const soldOut = !firstAvailable
  const shareUrl = typeof window === 'undefined' ? '' : window.location.href
  const stepBtn =
    'flex h-[49.5px] w-[33px] items-center justify-center rounded-[33px] border border-ink bg-primary shadow-[0_6.6px_9.9px_rgba(20,13,10,0.15)] disabled:opacity-40'

  useEffect(() => {
    const previous = document.title
    document.title = `${nft.name} · Kurio`
    return () => {
      document.title = previous
    }
  }, [nft.name])

  const pickEdition = (id: string, available: number) => {
    add.reset() // the "added" message described the previous selection
    setEditionId(id)
    setQty((q) => Math.min(q, Math.max(1, available)))
  }

  const stepper = (
    <div className="flex items-center gap-3" role="group" aria-label="Quantidade">
      <button type="button" className={stepBtn} aria-label="Diminuir quantidade" disabled={qty <= 1} onClick={() => (add.reset(), setQty((q) => q - 1))}>
        <img src={minus} alt="" className="size-[26px]" />
      </button>
      <output aria-live="polite" className="min-w-5 text-center text-xl">
        {qty}
      </output>
      <button type="button" className={stepBtn} aria-label="Aumentar quantidade" disabled={qty >= max} onClick={() => (add.reset(), setQty((q) => q + 1))}>
        <img src={plus} alt="" className="size-[26px]" />
      </button>
    </div>
  )

  return (
    <>
      <div className="flex flex-col gap-8 md:flex-row md:gap-8">
        {/* gallery */}
        <div className="flex gap-7 md:w-[573px] md:max-w-[55%] md:shrink-0">
          <div role="group" aria-label="Miniaturas" className="hidden w-[100px] shrink-0 flex-col gap-4 md:flex">
            {VIEWS.map((v, i) => (
              <button
                key={v.label}
                type="button"
                aria-label={v.label}
                aria-pressed={view === i}
                onClick={() => setView(i)}
                className={cn('size-[100px] overflow-hidden rounded-lg bg-surface-card', view === i && 'border border-primary')}
              >
                <img src={nftImage(nft.image, 480)} alt="" loading="lazy" className={cn('size-full object-cover', v.cls)} />
              </button>
            ))}
          </div>
          <div className="relative flex-1 self-start rounded-md bg-surface-card md:p-4">
            <div className="overflow-hidden rounded-3xl">
              <img
                src={nftImage(nft.image, 900)}
                srcSet={nftSrcSet(nft.image)}
                sizes="(min-width: 768px) 404px, 100vw"
                alt={`${nft.name}: ${VIEWS[view]?.label.toLowerCase()}`}
                width={900}
                height={900}
                fetchPriority="high"
                className={cn('aspect-square w-full object-cover transition-transform', VIEWS[view]?.cls)}
              />
            </div>
            <a href={nftImage(nft.image, 900)} target="_blank" rel="noreferrer" aria-label="Ampliar imagem (abre em nova aba)" className="absolute top-4 right-4 hidden md:block">
              <img src={zoom} alt="" className="size-[30px]" />
            </a>
          </div>
        </div>

        {/* info */}
        <div className="flex min-w-0 flex-1 flex-col gap-6 max-md:rounded-t-3xl max-md:bg-surface-card max-md:p-6 md:justify-between">
          <div className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-2xl font-bold md:text-[28px]">{nft.name}</h1>
              <p className="flex shrink-0 items-center gap-1 rounded-full border border-primary px-2 py-1 text-sm font-bold text-accent md:hidden">
                <Star className="size-3.5 fill-current" aria-hidden="true" />
                {nft.rating}
                <span className="font-normal text-text-secondary">({nft.reviewCount})</span>
              </p>
            </div>
            <div className="hidden items-center justify-between md:flex">
              <p className="text-[22px] leading-4 font-bold text-accent">{withUnit(nft.priceEth)}</p>
              <div className="flex items-center gap-1 text-[15px]">
                <Stars rating={nft.rating} />
                <span className="ml-1">
                  <span className="sr-only">Nota {nft.rating} de 5, </span>
                  {nft.reviewCount} avaliações de colecionadores
                </span>
              </div>
            </div>
            <hr className="hidden border-primary/40 md:block" />
          </div>

          <section className="flex flex-col gap-3">
            <h2 className="text-[15px] leading-4 font-bold">Sobre este NFT:</h2>
            <p className="text-sm leading-6 text-text-secondary">{nft.description}</p>
          </section>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-[15px] leading-4 font-bold">Edição:</legend>
            <div role="radiogroup" aria-label="Edição" onKeyDown={rovingKeys} className="flex flex-wrap gap-1.5">
              {nft.editions.map((e) => {
                const on = e.id === editionId
                const off = e.available === 0
                return (
                  <button
                    key={e.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on ? 0 : -1}
                    disabled={off}
                    onClick={() => pickEdition(e.id, e.available)}
                    className={cn('rounded-full border px-2.5 py-1.5 text-sm', on ? 'border-accent font-medium text-accent' : 'border-border-soft text-text-secondary', off && 'line-through opacity-50')}
                  >
                    {e.label}
                    {off && <span className="sr-only"> (esgotada)</span>}
                  </button>
                )
              })}
            </div>
            <p role="status" className="min-h-5 text-sm text-text-secondary">
              {soldOut
                ? 'Todas as edições deste NFT estão esgotadas.'
                : qty >= max
                  ? `Limite: ${max} ${max === 1 ? 'unidade disponível' : 'unidades disponíveis'} nesta edição.`
                  : ''}
            </p>
            {add.isError && (
              <p role="alert" className="text-sm text-red-400">
                {add.error instanceof ApiError ? add.error.message : 'Não foi possível adicionar ao carrinho.'}
              </p>
            )}
            {add.isSuccess && (
              <p role="status" className="text-sm text-accent">
                Adicionado ao carrinho. <Link to="/carrinho" className="underline">Ver carrinho</Link>
              </p>
            )}
          </fieldset>

          {/* purchase: inline on desktop, pinned bar on mobile */}
          <div className="flex flex-wrap items-center justify-between gap-4 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:flex-wrap max-md:rounded-t-3xl max-md:bg-surface-card max-md:p-6 max-md:pt-4">
            <div className="flex items-center gap-4 max-md:w-full max-md:justify-between">
              <span className="text-sm text-text-secondary md:hidden">Qtd.</span>
              {stepper}
              <p className="text-2xl font-bold text-accent md:hidden">{withUnit(nft.priceEth)}</p>
            </div>
            <div className="flex items-center gap-2 max-md:w-full">
              {/* Checkout is F6: "buy" puts the selection in the cart and opens it. */}
              <button type="button" disabled={soldOut || add.isPending} onClick={() => addToCart(true)} className="h-10 w-[130px] rounded-md bg-primary text-sm font-bold text-ink disabled:opacity-60 max-md:h-[60px] max-md:flex-1 max-md:rounded-full max-md:text-base">
                <span className="md:hidden">Comprar NFT</span>
                <span className="max-md:hidden">COMPRAR</span>
              </button>
<FavoriteButton nftId={nft.id} variant="desktop" />
              <button type="button" disabled={soldOut || add.isPending} onClick={() => addToCart(false)} aria-label="Adicionar ao carrinho" className="flex size-[60px] items-center justify-center rounded-full bg-primary/10 text-accent disabled:opacity-60 md:hidden">
                <ShoppingCart />
              </button>
            </div>
          </div>

          <dl className="flex flex-col gap-3 text-[15px] text-secondary">
            <div>
              <dt className="inline">ID do token: </dt>
              <dd className="inline">#{nft.tokenId}</dd>
            </div>
            <div>
              <dt className="inline">Coleção: </dt>
              <dd className="inline">{nft.collection}</dd>
            </div>
            <div>
              <dt className="inline">Atributos: </dt>
              <dd className="inline">{nft.attributes.join(', ')}</dd>
            </div>
          </dl>

          <div className="hidden items-center gap-2 md:flex">
            <p className="text-[15px] leading-4 font-bold">Compartilhar este NFT:</p>
            <a target="_blank" rel="noreferrer" aria-label="Compartilhar no LinkedIn" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}>
              <img src={linkedin} alt="" className="h-[14px] w-[15px]" />
            </a>
            <a aria-label="Compartilhar por e-mail" href={`mailto:?subject=${encodeURIComponent(nft.name)}&body=${encodeURIComponent(shareUrl)}`}>
              <img src={message} alt="" className="size-[18px]" />
            </a>
            <a target="_blank" rel="noreferrer" aria-label="Compartilhar no X (Twitter)" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(nft.name)}&url=${encodeURIComponent(shareUrl)}`}>
              <img src={twitter} alt="" className="h-3 w-4" />
            </a>
          </div>
        </div>
      </div>

      <section className="mt-16 flex flex-col gap-3 max-md:pb-48">
        <div role="tablist" aria-label="Informações do NFT" onKeyDown={rovingKeys} className="flex gap-8 border-b border-primary/40 text-[17px]">
          {(['details', 'reviews'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              id={`tab-${t}`}
              aria-selected={tab === t}
              tabIndex={tab === t ? 0 : -1}
              aria-controls={`panel-${t}`}
              onClick={() => setTab(t)}
              className={cn('-mb-px border-b-2 pb-3 leading-4', tab === t ? 'border-accent font-bold text-accent' : 'border-transparent')}
            >
              {t === 'details' ? 'Detalhes do NFT' : `Avaliações de colecionadores (${nft.reviewCount})`}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex flex-col gap-3 text-sm leading-6">
          {tab === 'details' ? (
            <>
              <p className="text-text-secondary">
                {nft.name} é uma obra digital finalizada à mão da coleção {nft.collection}. Cada atributo fica armazenado nos metadados do token e verificado na rede. A propriedade inclui a arte em alta resolução, lançamentos exclusivos para colecionadores e um registro permanente de procedência.
              </p>
              <dl className="flex flex-col gap-3">
                <div>
                  <dt className="font-bold">Rede:</dt>
                  <dd className="text-text-secondary">Cunhado na {NETWORKS.find((n) => n.id === nft.network)?.label} com procedência imutável e metadados armazenados no IPFS.</dd>
                </div>
                <div>
                  <dt className="font-bold">Categoria:</dt>
                  <dd className="text-text-secondary">{CATEGORIES.find((c) => c.id === nft.category)?.label}</dd>
                </div>
                <div>
                  <dt className="font-bold">Direitos autorais:</dt>
                  <dd className="text-text-secondary">5% nas vendas secundárias, pagos automaticamente pelos mercados compatíveis.</dd>
                </div>
                <div>
                  <dt className="font-bold">Contrato:</dt>
                  <dd className="text-text-secondary">0x7A42...19E8 • Contrato inteligente ERC-721 verificado.</dd>
                </div>
              </dl>
            </>
          ) : (
            <p className="text-text-secondary">
              Nota média {nft.rating} de 5, a partir de {nft.reviewCount} avaliações de colecionadores. Os comentários individuais não estão disponíveis nesta demonstração.
            </p>
          )}
        </div>
      </section>

      <Related nft={nft} />
    </>
  )
}

export function DetailPage() {
  const { nftId } = route.useParams()
  const { data, error, isPending, isFetching, refetch } = useQuery(nftDetailQuery(nftId))
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const round = 'flex size-9 items-center justify-center rounded-full border border-border-soft bg-surface-card text-accent'

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-4 md:px-6 md:pt-6 xl:px-0">
      <div className="mb-4 flex items-center justify-between md:hidden">
        {canGoBack ? (
          <button type="button" onClick={() => router.history.back()} aria-label="Voltar" className={round}>
            <ChevronLeft />
          </button>
        ) : (
          <Link to="/" aria-label="Voltar ao catálogo" className={round}>
            <ChevronLeft />
          </Link>
        )}
        <FavoriteButton nftId={nftId} variant="mobile" className={round} />
      </div>
      <nav aria-label="Trilha" className="mb-3 hidden text-[15px] font-bold md:block">
        <Link to="/">Início</Link> /{' '}
        <Link to="/" hash="catalogo">
          Mercado
        </Link>
      </nav>

      {isPending ? (
        <DetailSkeleton />
      ) : error ? (
        error instanceof ApiError && error.status === 404 ? (
          <div className="mx-auto flex max-w-xl flex-col items-center gap-4 py-16 text-center">
            <h1 className="text-2xl font-bold text-text-primary">NFT não encontrado</h1>
            <p className="text-text-secondary">O NFT “{nftId}” não existe ou foi removido.</p>
            <Link to="/" className="rounded-md bg-primary px-4 py-2 font-bold text-ink">
              Voltar ao catálogo
            </Link>
          </div>
        ) : (
          <ErrorState
            title="Não foi possível carregar o NFT"
            message={error instanceof ApiError ? error.message : 'Tente novamente em instantes.'}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        )
      ) : (
        <Content key={data.id} nft={data} />
      )}
    </div>
  )
}
