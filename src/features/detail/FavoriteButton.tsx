import { Heart } from 'lucide-react'
import { useFavorite } from '@/api/favorites'
import { cn } from '@/lib/utils'

export function FavoriteButton({ nftId, variant, className }: { nftId: string; variant: 'desktop' | 'mobile'; className?: string }) {
  const { isFavorite, toggle, failed } = useFavorite(nftId)
  return (
    <div className={cn('relative', variant === 'desktop' ? 'max-md:hidden' : 'md:hidden')}>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={isFavorite}
        aria-label={variant === 'mobile' ? 'Favoritar' : undefined}
        className={
          variant === 'desktop'
            ? 'flex h-10 w-[130px] items-center justify-center gap-2 rounded-md border border-primary text-sm font-medium text-accent'
            : className
        }
      >
        <Heart className={variant === 'desktop' ? 'size-5' : 'size-4'} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
        {variant === 'desktop' && 'Favoritar'}
      </button>
      {failed && (
        <p role="alert" className="absolute right-0 top-full z-10 mt-1 w-56 text-sm text-red-400">
          Não foi possível atualizar seus favoritos. Tente novamente.
        </p>
      )}
    </div>
  )
}
