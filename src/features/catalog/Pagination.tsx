import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

// A page change keeps the reader at the top of the catalog (not the top of the page), easing there unless motion is reduced.
const scrollTo = () => ({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? ('auto' as const) : ('smooth' as const), block: 'start' as const })
const box = 'flex size-[35px] items-center justify-center rounded-[4px] border border-border text-lg'

// shortcut: renders every page number; fine while the catalog is a handful of pages, switch to a windowed list beyond ~10.
export function Pagination({ page, totalPages }: { page: number; totalPages: number }) {
  if (totalPages <= 1) return null
  const go = (p: number) => (prev: Record<string, unknown>) => ({ ...prev, page: p === 1 ? undefined : p })
  return (
    <nav aria-label="Paginação" className="flex items-center gap-2">
      {page > 1 && (
        <Link to="/" search={go(page - 1)} hash="catalogo" hashScrollIntoView={scrollTo()} aria-label="Página anterior" className={box}>
          <ChevronLeft className="size-4" />
        </Link>
      )}
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
        <Link
          key={p}
          to="/"
          search={go(p)}
          hash="catalogo"
          hashScrollIntoView={scrollTo()}
          aria-label={`Página ${p}`}
          aria-current={p === page ? 'page' : undefined}
          className={cn(box, p === page && 'border-primary bg-primary font-bold text-ink')}
        >
          {p}
        </Link>
      ))}
      {page < totalPages && (
        <Link to="/" search={go(page + 1)} hash="catalogo" hashScrollIntoView={scrollTo()} aria-label="Próxima página" className={box}>
          <ChevronRight className="size-4" />
        </Link>
      )}
    </nav>
  )
}
