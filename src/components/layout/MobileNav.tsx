import { Link } from '@tanstack/react-router'
import { Heart, Home, ScanSearch, ShoppingCart, User } from 'lucide-react'
import { cn } from '@/lib/utils'

const idle = 'flex size-10 items-center justify-center text-text-secondary opacity-60'

// Favorites is disabled until its screen exists. The centre button focuses the search field.
export function MobileNav() {
  return (
    <nav
      aria-label="Navegação inferior"
      className="fixed inset-x-0 bottom-0 z-30 flex h-[88px] items-center justify-between rounded-t-[40px] bg-surface-card px-8 pb-2 md:hidden"
    >
      <Link
        to="/"
        aria-label="Início"
        activeOptions={{ exact: true }}
        activeProps={{ className: 'text-accent' }}
        inactiveProps={{ className: 'text-text-secondary' }}
        className="flex size-10 items-center justify-center"
      >
        <Home />
      </Link>
      <span aria-disabled="true" role="img" aria-label="Favoritos (em breve)" className={cn(idle)}>
        <Heart />
      </span>
      <Link
        to="/"
        hash="busca"
        aria-label="Buscar NFTs"
        className="-mt-12 flex size-[64px] items-center justify-center rounded-full bg-primary text-ink shadow-lg ring-8 ring-background"
      >
        <ScanSearch className="size-7" />
      </Link>
      <Link to="/carrinho" aria-label="Carrinho" className="flex size-10 items-center justify-center text-text-secondary">
        <ShoppingCart />
      </Link>
      {/* Profile arrives in F8; until then this is the mobile way into sign-in. */}
      <Link to="/login" aria-label="Entrar" className="flex size-10 items-center justify-center text-text-secondary">
        <User />
      </Link>
    </nav>
  )
}
