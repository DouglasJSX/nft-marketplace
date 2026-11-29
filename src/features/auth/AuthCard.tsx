import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/utils'

const tab = 'text-base'

// Figma shows this card as a modal over the home page. As a routed page it works for direct access and
// "return to where you were" (`?redirect=`); documented as a deviation in ARCHITECTURE.md.
export function AuthCard({ mode, intro, redirect, children }: { mode: 'login' | 'signup'; intro: string; redirect?: string; children: ReactNode }) {
  return (
    <div className="mx-auto my-10 w-full max-w-[420px] border-b-[6px] border-primary bg-surface-card px-6 pt-8 pb-8 md:my-16">
      <h1 className="sr-only">{mode === 'login' ? 'Entrar' : 'Criar conta'}</h1>
      <nav aria-label="Entrar ou criar conta" className="flex items-center justify-center gap-3 text-center">
        <Link to="/login" search={{ redirect }} aria-current={mode === 'login' ? 'page' : undefined} className={cn(tab, mode === 'login' ? 'text-primary' : 'text-text-primary')}>
          Entrar
        </Link>
        <span aria-hidden className="h-4 w-px bg-primary" />
        <Link to="/cadastro" search={{ redirect }} aria-current={mode === 'signup' ? 'page' : undefined} className={cn(tab, mode === 'signup' ? 'text-primary' : 'text-text-primary')}>
          Criar conta
        </Link>
      </nav>
      <p className="mt-6 text-center text-xs text-text-secondary">{intro}</p>
      <div className="mt-6">{children}</div>
      <div className="mt-6 border-t border-border pt-4 text-center text-xs text-text-secondary">
        <p>Ou continue com</p>
        {/* Social providers are outside the scope of this demo: shown disabled, as in the layout. */}
        {['Google', 'Facebook'].map((p) => (
          <button key={p} type="button" disabled title="Fora do escopo desta demonstração" className="mt-3 h-8 w-full cursor-not-allowed rounded border border-border text-[10px] opacity-60">
            Continuar com {p}
          </button>
        ))}
      </div>
    </div>
  )
}
