import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// Decorative placeholder: callers give it the final dimensions so nothing shifts when content arrives.
export const Skeleton = ({ className, ...props }: ComponentProps<'div'>) => (
  <div aria-hidden="true" className={cn('skeleton rounded-md', className)} {...props} />
)
