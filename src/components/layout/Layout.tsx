import { useEffect, type ReactNode } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { Footer } from './Footer'
import { Header } from './Header'
import { MobileNav } from './MobileNav'

const TITLES: Record<string, string> = {
  '/': 'Kurio — Marketplace de NFTs',
  '/login': 'Entrar · Kurio',
  '/cadastro': 'Criar conta · Kurio',
  '/carrinho': 'Carrinho · Kurio',
  '/pagamento': 'Pagamento · Kurio',
  '/perfil': 'Perfil · Kurio',
  '/carteiras': 'Carteiras · Kurio',
  '/em-breve': 'Em breve · Kurio',
}

export function Layout({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const pagina = useRouterState({ select: (s) => (s.location.search as { pagina?: string }).pagina })
  const home = path === '/'
  // "Criadores" and "Aprenda" land on /em-breve?pagina=...: the menu item of that name is the current one.
  const current = home ? 'home' : path === '/em-breve' && pagina === 'Criadores' ? 'creators' : path === '/em-breve' && pagina === 'Aprenda' ? 'learn' : 'market'
  // One title per screen. The NFT detail sets its own (the NFT name) and orders are looked up by id.
  useEffect(() => {
    if (path.startsWith('/nfts/')) return
    document.title = path.startsWith('/pedidos/') ? 'Pedido · Kurio' : (TITLES[path] ?? 'Kurio')
  }, [path])
  return (
    <div className="min-h-dvh">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-primary focus:p-2 focus:text-ink">
        Pular para o conteúdo
      </a>
      <Header current={current} />
      <main id="conteudo" className={home ? 'pb-28 md:pb-0' : ''}>
        {children}
      </main>
      <Footer />
      {home && <MobileNav />}
    </div>
  )
}
