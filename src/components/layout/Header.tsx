import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { sessionQuery } from '@/api/auth'
import { useCart } from '@/api/cart'
import searchIcon from '@/assets/icons/search.svg'
import cartIcon from '@/assets/icons/cart.svg'
import logoutIcon from '@/assets/icons/logout.svg'
import { useSignOut } from '@/features/profile/useSignOut'
import { cn } from '@/lib/utils'

const navItem = 'relative h-11 text-base text-foreground'
// The router sets aria-current itself: without exact + includeHash every link to "/" would always count as the current page.
const active = 'font-bold text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-accent'

export function Header({ current }: { current: 'home' | 'market' | 'creators' | 'learn' }) {
  const { data: user } = useQuery(sessionQuery)
  const { count } = useCart()
  const signOut = useSignOut()
  return (
    <header className="hidden md:block">
      <div className="mx-auto max-w-[1200px] px-6 pt-6 xl:px-0">
        <div className="flex h-11 items-start justify-between border-b border-border">
          <Link to="/" className="w-40 py-2 text-sm font-bold tracking-[0.1em] text-foreground">
            KURIO
          </Link>
          <nav aria-label="Principal" className="flex gap-10">
            <Link to="/" className={cn(navItem, current === 'home' && active)} aria-current={current === 'home' ? 'page' : undefined} activeOptions={{ exact: true, includeHash: true }}>
              Início
            </Link>
            <Link
              to="/"
              hash="catalogo"
              className={cn(navItem, current === 'market' && active)}
              aria-current={current === 'market' ? 'page' : undefined} activeOptions={{ exact: true, includeHash: true }}
            >
              Mercado
            </Link>
            <Link to="/em-breve" search={{ pagina: 'Criadores' }} className={cn(navItem, current === 'creators' && active)} aria-current={current === 'creators' ? 'page' : undefined}>
              Criadores
            </Link>
            <Link to="/em-breve" search={{ pagina: 'Aprenda' }} className={cn(navItem, current === 'learn' && active)} aria-current={current === 'learn' ? 'page' : undefined}>
              Aprenda
            </Link>
          </nav>
          <div className="flex items-center gap-7">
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
                <Link to="/perfil" className="text-sm text-text-secondary hover:text-accent">
                  Meu perfil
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
      </div>
    </header>
  )
}
