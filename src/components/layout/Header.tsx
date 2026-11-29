import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useRouter } from '@tanstack/react-router'
import { logout, resetSession, sessionQuery } from '@/api/auth'
import { useCart } from '@/api/cart'
import searchIcon from '@/assets/icons/search.svg'
import cartIcon from '@/assets/icons/cart.svg'
import logoutIcon from '@/assets/icons/logout.svg'
import { cn } from '@/lib/utils'

const navItem = 'relative pb-[9px] text-base text-foreground'
const active = 'font-bold text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent'

// "Criadores" and "Aprenda" are out of scope: they render disabled instead of pretending to work.
const soon = 'cursor-not-allowed opacity-60'

export function Header({ current }: { current: 'home' | 'market' }) {
  const { data: user } = useQuery(sessionQuery)
  const { count } = useCart()
  const qc = useQueryClient()
  const router = useRouter()
  // Sign-out drops every private cache entry; realtime subscriptions are released with it once they exist (F7).
  const signOut = async () => {
    await logout()
    resetSession(qc, null)
    await router.navigate({ to: '/' })
  }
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
          <Link to="/carrinho" aria-label={count ? `Carrinho, ${count} ${count === 1 ? 'item' : 'itens'}` : 'Carrinho'} className="relative">
            <img src={cartIcon} alt="" className="size-6" />
            {count > 0 && (
              <span aria-hidden="true" className="absolute -top-1.5 -right-2 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-ink">
                {count}
              </span>
            )}
          </Link>
          {user ? (
            <>
              <Link to="/carteiras" className="text-sm text-text-secondary hover:text-accent">
                Carteiras
              </Link>
              <span className="max-w-32 truncate text-sm text-text-secondary">{user.username}</span>
              <button type="button" onClick={signOut} className="flex h-[35px] items-center justify-center gap-1 rounded-md bg-primary px-4 font-medium text-ink">
                <img src={logoutIcon} alt="" className="size-5" />
                Sair
              </button>
            </>
          ) : (
            <Link to="/login" className="flex h-[35px] w-[100px] items-center justify-center gap-1 rounded-md bg-primary font-medium text-ink">
              <img src={logoutIcon} alt="" className="size-5" />
              Entrar
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}
