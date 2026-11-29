import { Link } from '@tanstack/react-router'
import searchIcon from '@/assets/icons/search.svg'
import cartIcon from '@/assets/icons/cart.svg'
import logoutIcon from '@/assets/icons/logout.svg'
import { cn } from '@/lib/utils'

const navItem = 'relative pb-[9px] text-base text-foreground'
const active = 'font-bold text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent'

// Cart, sign-in, "Criadores" and "Aprenda" are not built yet (cart, auth) or are out of scope:
// they render disabled instead of pretending to work.
const soon = 'cursor-not-allowed opacity-60'

export function Header({ current }: { current: 'home' | 'market' }) {
  return (
    <header className="hidden border-b border-border md:block">
      <div className="mx-auto flex max-w-[1200px] items-start justify-between px-6 xl:px-0">
        <Link to="/" className="py-2 text-sm font-bold tracking-[0.1em] text-foreground">
          KURIO
        </Link>
        <nav aria-label="Principal" className="flex gap-10">
          <Link to="/" className={cn(navItem, current === 'home' && active)} aria-current={current === 'home' ? 'page' : undefined}>
            Início
          </Link>
          <Link
            to="/"
            hash="catalogo"
            className={cn(navItem, current === 'market' && active)}
            aria-current={current === 'market' ? 'page' : undefined}
          >
            Mercado
          </Link>
          <span aria-disabled="true" title="Fora do escopo desta demonstração" className={cn(navItem, soon)}>
            Criadores
          </span>
          <span aria-disabled="true" title="Fora do escopo desta demonstração" className={cn(navItem, soon)}>
            Aprenda
          </span>
        </nav>
        <div className="flex items-center gap-7 pb-[9px]">
          <Link to="/" hash="busca" aria-label="Buscar NFTs">
            <img src={searchIcon} alt="" className="size-5" />
          </Link>
          <button type="button" aria-disabled="true" title="Carrinho disponível em breve" aria-label="Carrinho" className={soon}>
            <img src={cartIcon} alt="" className="size-6" />
          </button>
          <button
            type="button"
            aria-disabled="true"
            title="Login disponível em breve"
            className={cn('flex h-[35px] w-[100px] items-center justify-center gap-1 rounded-md bg-primary font-medium text-ink', soon)}
          >
            <img src={logoutIcon} alt="" className="size-5" />
            Entrar
          </button>
        </div>
      </div>
    </header>
  )
}
