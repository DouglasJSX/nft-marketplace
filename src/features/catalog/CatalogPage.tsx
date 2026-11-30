import { useEffect, useId, useRef, useState } from 'react'
import { getRouteApi, Link, useLocation } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Dialog } from 'radix-ui'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import promoMask from '@/assets/icons/promo-mask.svg'
import { ApiError } from '@/api/client'
import { featuredNftQuery, nftListQuery, SORTS, TABS, type Nft } from '@/api/nfts'
import { ErrorState } from '@/components/ErrorState'
import { Skeleton } from '@/components/ui/skeleton'
import { nftImage, nftSrcSet } from '@/lib/nftImage'
import { withUnit } from '@/lib/money'
import { cn } from '@/lib/utils'
import { Filters } from './Filters'
import { Hero } from './Hero'
import { NftCard, NftCardSkeleton } from './NftCard'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Pagination } from './Pagination'
import { PAGE_SIZE, toParams, type CatalogSearch } from './search'

const route = getRouteApi('/')

function SearchField({ value, onCommit, className }: { value: string; onCommit: (q: string) => void; className?: string }) {
  const id = useId() // two fields exist (mobile bar + toolbar); ids must stay unique
  const [draft, setDraft] = useState(value)
  const lastCommitted = useRef(value)

  // URL changed from outside (back/forward, clear filters): adopt it, but never overwrite what the user is still typing.
  useEffect(() => {
    if (value !== lastCommitted.current) {
      lastCommitted.current = value
      setDraft(value)
    }
  }, [value])

  // Debounced: one request per pause in typing, not per keystroke.
  useEffect(() => {
    if (draft === lastCommitted.current) return
    const t = setTimeout(() => {
      lastCommitted.current = draft
      onCommit(draft)
    }, 300)
    return () => clearTimeout(t)
  }, [draft, onCommit])

  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className={cn('relative', className)}>
      <label className="sr-only" htmlFor={id}>
        Buscar NFTs
      </label>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-accent" />
      <input
        id={id}
        data-search
        type="search"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Explorar coleções"
        className="h-12 w-full rounded-lg bg-surface-card pr-3 pl-10 text-text-secondary placeholder:text-text-secondary md:h-10 md:text-sm"
      />
    </form>
  )
}

function FeaturedBanner() {
  const { data, isError } = useQuery(featuredNftQuery)
  if (isError) return null // decorative slot: a failure here should not add an error box to the page
  return (
    <section aria-label="NFT em destaque" className="flex h-[470px] flex-col gap-4 bg-linear-to-b from-primary/10 to-primary/[0.03] pt-6 pb-1">
      <h2 className="px-5 text-2xl leading-8 font-bold text-accent">NFT EM DESTAQUE</h2>
      <p className="px-5 text-center text-[22px] leading-4 font-bold">OFERTA LIMITADA</p>
      {data ? (
        <Link to="/nfts/$nftId" params={{ nftId: data.id }} className="flex flex-col gap-1 px-0">
          <img src={nftImage(data.image, 480)} srcSet={nftSrcSet(data.image)} sizes="310px" alt={data.name} width={310} height={368} loading="lazy" className="h-[368px] w-full rounded-[22px] object-cover" />
          <span className="sr-only">
            {data.name}, {withUnit(data.priceEth)}
          </span>
        </Link>
      ) : (
        <Skeleton className="h-[368px] rounded-[22px]" />
      )}
    </section>
  )
}

const PROMOS: { title: string; text: string; image: Nft['image']; search: Partial<CatalogSearch> }[] = [
  { title: 'Lançamentos gênesis de edição limitada', text: 'Colecione edições escassas diretamente dos criadores antes da revelação pública.', image: 'emerald', search: { tab: 'new' } },
  { title: 'Arte digital selecionada e muito mais', text: 'Explore novos artistas, coleções verificadas e obras digitais que definem a cultura.', image: 'noir', search: { category: ['arte-digital'] } },
]

function Promos() {
  return (
    <section aria-label="Destaques" className="mt-24 hidden gap-6 md:grid md:grid-cols-2">
      {PROMOS.map((p) => (
        <article key={p.title} className="relative flex h-[250px] items-center justify-end overflow-hidden rounded-lg bg-surface-card">
          <img src={promoMask} alt="" className="absolute inset-0 size-full" />
          <img src={nftImage(p.image, 480)} alt="" loading="lazy" width={292} height={250} className="absolute top-0 left-0 h-[250px] w-[45%] rounded-[18px] object-cover" />
          <div className="relative flex w-1/2 flex-col items-end gap-3 pr-8 text-right">
            <h2 className="text-lg leading-6 font-bold">{p.title}</h2>
            <p className="text-sm leading-6 text-text-secondary">{p.text}</p>
            <Link to="/" search={p.search} hash="catalogo" className="flex h-10 w-[140px] items-center justify-center rounded-md bg-primary text-sm font-medium text-ink">
              Explorar →
            </Link>
          </div>
        </article>
      ))}
    </section>
  )
}

export function CatalogPage() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const [drawer, setDrawer] = useState(false)
  const drawerTrigger = useRef<HTMLButtonElement>(null) // taps may not focus the opener, so Radix has nothing to restore
  const params = toParams(search)
  const { data, isError, error, isPending, isFetching, isPlaceholderData, refetch } = useQuery(nftListQuery(params))

  // Any filter change goes back to page 1; typing in the search box replaces the history entry instead of stacking one per pause.
  const update = (patch: Partial<CatalogSearch>, replace = false) =>
    // resetScroll: false: applying a filter must not throw the reader to the top of the page.
    navigate({ search: (prev) => ({ ...prev, ...patch, page: undefined }), replace, resetScroll: false })
  const [clears, setClears] = useState(0) // remounts SearchField so a pending, uncommitted draft is dropped too
  const clear = () => {
    setClears((n) => n + 1)
    void navigate({ search: {}, hash: 'catalogo' })
  }
  const commitQuery = (q: string) => update({ q: q || undefined }, true)

  const hasFilters = Boolean(search.q || search.category?.length || search.network?.length || search.minPrice || search.maxPrice || search.tab)

  // "#busca" links (header icon, mobile centre button) land here: focus the search field that is actually visible.
  const hash = useLocation({ select: (l) => l.hash })
  useEffect(() => {
    if (hash !== 'busca') return
    document.querySelectorAll<HTMLInputElement>('[data-search]').forEach((el) => el.offsetParent && el.focus())
  }, [hash])

  const filters = (
    <Filters search={search} facets={data?.facets} onChange={(patch) => update(patch)} onClear={clear} hasFilters={hasFilters} />
  )

  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-6 xl:px-0">
      <div className="flex items-center gap-3 pt-6 md:hidden">
        <SearchField key={clears} value={search.q ?? ''} onCommit={commitQuery} className="flex-1" />
        <button ref={drawerTrigger} type="button" onClick={() => setDrawer(true)} aria-label="Abrir filtros" className="flex size-12 items-center justify-center rounded-lg bg-primary text-ink">
          <SlidersHorizontal />
        </button>
      </div>

      <Hero />

      <div id="catalogo" className="mt-8 flex scroll-mt-4 gap-12 md:mt-16">
        <aside aria-label="Filtros" className="hidden w-[310px] shrink-0 flex-col gap-6 lg:flex">
          {filters}
          <FeaturedBanner />
        </aside>

        <section aria-label="Catálogo" className="flex min-w-0 flex-1 flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
            <div role="group" aria-label="Seção do catálogo" className="flex gap-5 text-[15px] leading-4 font-medium">
              {TABS.map((t) => {
                const on = (search.tab ?? 'all') === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => update({ tab: t.id === 'all' ? undefined : t.id })}
                    className={cn('border-b-2 pb-1', on ? 'border-accent text-accent' : 'border-transparent text-foreground')}
                  >
                    {t.label}
                  </button>
                )
              })}
            </div>
            <div className="flex items-center gap-4">
              <SearchField key={clears} value={search.q ?? ''} onCommit={commitQuery} className="hidden w-56 md:block" />
              <button type="button" onClick={() => setDrawer(true)} className="flex items-center gap-2 text-[15px] lg:hidden">
                <SlidersHorizontal className="size-4" /> Filtros
              </button>
              <label className="flex items-center gap-2 text-[15px]">
                <span className="max-md:sr-only">Ordenar por:</span>
                <Select value={search.sort ?? 'recent'} onValueChange={(v) => update({ sort: v === 'recent' ? undefined : (v as CatalogSearch['sort']) })}>
                  <SelectTrigger className="cursor-pointer">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="end">
                    {SORTS.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
          </div>

          <p role="status" className="text-sm text-text-secondary">
            {data ? `${data.total} ${data.total === 1 ? 'NFT encontrado' : 'NFTs encontrados'}` : ''}
            {isFetching && data ? ' · atualizando…' : ''}
          </p>

          {isError ? (
            <ErrorState
              title="Não foi possível carregar o catálogo"
              message={error instanceof ApiError ? error.message : 'Tente novamente em instantes.'}
              onRetry={() => void refetch()}
              retrying={isFetching}
            />
          ) : isPending ? (
            <div aria-busy="true" aria-label="Carregando NFTs" className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-y-[72px]">
              {Array.from({ length: PAGE_SIZE }, (_, i) => (
                <NftCardSkeleton key={i} />
              ))}
            </div>
          ) : data.items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card p-10 text-center">
              <p className="text-lg font-bold text-text-primary">Nenhum NFT encontrado</p>
              <p className="text-sm text-text-secondary">Ajuste a busca ou remova alguns filtros.</p>
              {hasFilters && (
                <button type="button" onClick={clear} className="rounded-md bg-primary px-4 py-2 font-bold text-ink transition-colors hover:bg-accent">
                  Limpar filtros
                </button>
              )}
            </div>
          ) : (
            <div aria-busy={isPlaceholderData} className={cn('grid grid-cols-2 gap-x-4 gap-y-10 transition-opacity md:grid-cols-3 lg:gap-y-[72px]', isPlaceholderData && 'opacity-60')}>
              {data.items.map((nft) => (
                <NftCard key={nft.id} nft={nft} />
              ))}
            </div>
          )}

          {data && <div className="flex justify-end"><Pagination page={data.page} totalPages={data.totalPages} /></div>}
        </section>
      </div>

      <Promos />

      <Dialog.Root open={drawer} onOpenChange={setDrawer}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
          <Dialog.Content aria-describedby={undefined} onCloseAutoFocus={(e) => (e.preventDefault(), drawerTrigger.current?.focus())} className="fixed inset-y-0 left-0 z-50 flex w-[min(340px,90vw)] flex-col overflow-y-auto bg-background">
            <div className="flex items-center justify-between p-4">
              <Dialog.Title className="text-lg font-bold">Filtros</Dialog.Title>
              <Dialog.Close aria-label="Fechar filtros" className="rounded-md p-1">
                <X />
              </Dialog.Close>
            </div>
            {filters}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

export type { CatalogSearch }
