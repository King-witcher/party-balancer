import type { ComponentProps } from 'react'
import * as LabelPrimitive from '@radix-ui/react-label'

import { cn } from '@/shared/utils'

function Label({
  className,
  ...props
}: ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'flex select-none items-center gap-2 font-medium text-gold-2 text-sm leading-none',
        className
      )}
      {...props}
    />
  )
}

export { Label }
