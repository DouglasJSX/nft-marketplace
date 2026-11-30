import { useState } from 'react'
import { Slider } from 'radix-ui'
import { CATEGORIES, NETWORKS, type NftList } from '@/api/nfts'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { fromCents, toCents } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { CatalogSearch } from './search'

type Option = { id: string; label: string }
const heading = 'text-lg leading-4 font-bold text-foreground'

function CheckGroup({
  legend,
  options,
  counts,
  selected,
  onChange,
}: {
  legend: string
  options: readonly Option[]
  counts?: { id: string; count: number }[]
  selected: string[]
  onChange: (next: string[]) => void
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className={cn(heading, 'mb-3')}>{legend}</legend>
      {options.map((o) => {
        const count = counts?.find((c) => c.id === o.id)?.count
        const on = selected.includes(o.id)
        return (
          <label key={o.id} className={cn('flex cursor-pointer items-center justify-between gap-3 px-3 text-[15px] leading-10', on ? 'font-bold text-accent' : 'text-text-secondary')}>
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={on}
                onChange={() => onChange(on ? selected.filter((s) => s !== o.id) : [...selected, o.id])}
                className="peer sr-only"
              />
              {/* the box makes "selected" visible without relying on colour alone */}
              <span aria-hidden="true" className="flex size-3.5 items-center justify-center rounded-[3px] border border-border-soft text-[10px] peer-checked:border-accent peer-checked:bg-accent peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                {on ? '✓' : ''}
              </span>
              {o.label}
            </span>
            <span className="font-bold">{count === undefined ? '' : `(${count})`}</span>
          </label>
        )
      })}
    </fieldset>
  )
}

function PriceFilter({ bounds, search, onApply }: { bounds: NftList['facets']['price']; search: CatalogSearch; onApply: (min?: string, max?: string) => void }) {
  const lo = toCents(bounds.min)
  const hi = toCents(bounds.max)
  const [range, setRange] = useState<[number, number]>([search.minPrice ? toCents(search.minPrice) : lo, search.maxPrice ? toCents(search.maxPrice) : hi])
  return (
    <div className="flex flex-col gap-3">
      <h3 className={heading}>Faixa de preço</h3>
      <div className="flex flex-col gap-3 pl-3">
        <Slider.Root
          min={lo}
          max={hi}
          step={1}
          minStepsBetweenThumbs={0}
          value={range}
          onValueChange={(v) => setRange([v[0]!, v[1]!])}
          className="relative flex h-4 w-full touch-none items-center select-none"
        >
          <Slider.Track className="relative h-0.5 grow bg-border-soft">
            <Slider.Range className="absolute h-full bg-primary" />
          </Slider.Track>
          {['Preço mínimo', 'Preço máximo'].map((label) => (
            <Slider.Thumb key={label} aria-label={label} className="block size-[15px] rounded-full border-2 border-primary bg-ink" />
          ))}
        </Slider.Root>
        <p className="text-[15px]">Preço: {fromCents(range[0]).replace('.', ',')} - {fromCents(range[1]).replace('.', ',')} ETH</p>
        <Button type="button" className="h-auto w-fit px-3 py-2 text-base font-bold" onClick={() => onApply(range[0] <= lo ? undefined : fromCents(range[0]), range[1] >= hi ? undefined : fromCents(range[1]))}>
          Aplicar
        </Button>
      </div>
    </div>
  )
}

export function Filters({
  search,
  facets,
  onChange,
  onClear,
  hasFilters,
}: {
  search: CatalogSearch
  facets?: NftList['facets']
  onChange: (patch: Partial<CatalogSearch>) => void
  onClear: () => void
  hasFilters: boolean
}) {
  return (
    <div className="flex flex-col gap-10 bg-surface-card p-5">
      {facets ? (
        <>
          <CheckGroup
            legend="Coleções"
            options={CATEGORIES}
            counts={facets.category}
            selected={search.category ?? []}
            onChange={(v) => onChange({ category: v.length ? v : undefined })}
          />
          {/* keyed on the applied range so back/forward navigation resets the slider to the URL */}
          <PriceFilter
            key={`${search.minPrice}-${search.maxPrice}-${facets.price.min}-${facets.price.max}`}
            bounds={facets.price}
            search={search}
            onApply={(minPrice, maxPrice) => onChange({ minPrice, maxPrice })}
          />
          <CheckGroup
            legend="Rede"
            options={NETWORKS}
            counts={facets.network}
            selected={search.network ?? []}
            onChange={(v) => onChange({ network: v.length ? v : undefined })}
          />
        </>
      ) : (
        <div aria-hidden="true" className="flex flex-col gap-3">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-6" />
          ))}
        </div>
      )}
      {hasFilters && (
        <Button type="button" variant="outline" onClick={onClear} className="border-border-soft bg-transparent text-text-primary hover:border-accent hover:bg-surface-dark hover:text-accent">
          Limpar filtros
        </Button>
      )}
    </div>
  )
}
