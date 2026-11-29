import type { ReactNode } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { Footer } from './Footer'
import { Header } from './Header'
import { MobileNav } from './MobileNav'

export function Layout({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const home = path === '/'
  return (
    <div className="min-h-dvh">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-primary focus:p-2 focus:text-ink">
        Pular para o conteúdo
      </a>
      <Header current={home ? 'home' : 'market'} />
      <main id="conteudo" className={home ? 'pb-28 md:pb-0' : ''}>
        {children}
      </main>
      <Footer />
      {home && <MobileNav />}
    </div>
  )
}
