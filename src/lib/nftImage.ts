import type { Nft } from '@/api/nfts'

// Two pre-sized WebP renditions per artwork (480 for cards, 900 for the detail view), served from /public.
export const nftImage = (image: Nft['image'], size: 480 | 900) => `/nfts/${image}-${size}.webp`
export const nftSrcSet = (image: Nft['image']) => `${nftImage(image, 480)} 480w, ${nftImage(image, 900)} 900w`
