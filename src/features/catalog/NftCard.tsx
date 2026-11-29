import { Link } from '@tanstack/react-router'
import type { Nft } from '@/api/nfts'
import { Skeleton } from '@/components/ui/skeleton'
import { nftImage, nftSrcSet } from '@/lib/nftImage'
import { withUnit } from '@/lib/money'

export const isSoldOut = (nft: Nft) => nft.editions.every((e) => e.available === 0)

export function NftCard({ nft }: { nft: Nft }) {
  return (
    <Link to="/nfts/$nftId" params={{ nftId: nft.id }} data-testid="nft-card" className="group flex flex-col gap-3 rounded-md">
      <div className="relative aspect-[258/300] bg-surface-card px-[1.5%] pt-[8%]">
        <img
          src={nftImage(nft.image, 480)}
          srcSet={nftSrcSet(nft.image)}
          sizes="(min-width: 1024px) 258px, (min-width: 768px) 30vw, 45vw"
          alt={nft.name}
          width={480}
          height={480}
          loading="lazy"
          className="aspect-square w-full rounded-[15px] object-cover transition-transform group-hover:scale-[1.02]"
        />
        {isSoldOut(nft) && (
          <span className="absolute top-0 left-0 bg-primary px-3 py-1 text-sm font-bold text-ink">ESGOTADO</span>
        )}
      </div>
      <p className="text-base leading-4">{nft.name}</p>
      <p className="flex items-center gap-3 text-lg leading-4">
        <span className="font-bold text-accent">{withUnit(nft.priceEth)}</span>
        {nft.compareAtEth && (
          <>
            <s className="text-secondary" aria-hidden="true">
              {withUnit(nft.compareAtEth)}
            </s>
            <span className="sr-only">Preço anterior {withUnit(nft.compareAtEth)}</span>
          </>
        )}
      </p>
    </Link>
  )
}

// Same box as NftCard, so the grid does not shift when data arrives.
export const NftCardSkeleton = () => (
  <div className="flex flex-col gap-3">
    <Skeleton className="aspect-[258/300] rounded-none" />
    <Skeleton className="h-4 w-3/4" />
    <Skeleton className="h-4 w-1/3" />
  </div>
)
