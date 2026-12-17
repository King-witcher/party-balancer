import type { ComponentProps } from 'react'
import { cn } from '@/shared/utils'

export function Panel({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cn('hex-frame p-6', className)} {...rest} />
}
