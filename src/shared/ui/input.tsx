import type { ComponentProps } from 'react'

import { cn } from '@/shared/utils'

function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'hex-field h-10 w-full min-w-0 px-3 text-base disabled:cursor-not-allowed disabled:opacity-50 md:text-[15px]',
        className
      )}
      {...props}
    />
  )
}

export { Input }
