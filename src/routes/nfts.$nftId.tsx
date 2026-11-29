import { createFileRoute } from '@tanstack/react-router'
import { DetailPage } from '@/features/detail/DetailPage'

export const Route = createFileRoute('/nfts/$nftId')({ component: DetailPage })
