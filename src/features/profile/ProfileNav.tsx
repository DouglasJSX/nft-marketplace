import { Link } from '@tanstack/react-router'
import { useSignOut } from './useSignOut'

const item = 'flex items-center border-l-4 border-transparent px-3 py-2 text-sm text-text-secondary whitespace-nowrap'
const on = {
  className: 'border-primary bg-surface-card font-bold text-accent',
  'aria-current': 'page' as const,
}

// Only the sections that exist: the other Figma entries (activity, offers, downloads, support) are out of scope.
export function ProfileNav() {
  const signOut = useSignOut()
  return (
    <nav aria-label="Meu perfil" className="flex overflow-x-auto bg-surface-card md:w-[220px] md:shrink-0 md:flex-col md:self-start">
      <p className="hidden px-3 py-2 text-[17px] font-bold text-foreground md:block">Meu perfil</p>
      <Link to="/perfil" activeProps={on} className={item}>
        Dados do perfil
      </Link>
      <Link to="/carteiras" activeProps={on} className={item}>
        Carteiras
      </Link>
      <button type="button" onClick={signOut} className={`${item} font-bold text-primary`}>
        Sair
      </button>
    </nav>
  )
}
