import { Search } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/shared/utils'

type Props = Omit<ComponentProps<'input'>, 'type'> & {
  /** Nome acessível do campo. */
  'aria-label': string
  /** Texto curto no fim do campo, como o que a tecla Enter vai fazer. */
  hint?: ReactNode
}

export function SearchField({ className, hint, ...props }: Props) {
  return (
    <label
      className={cn(
        'hex-field flex h-10 min-w-0 cursor-text items-center gap-2.5 px-3',
        className
      )}
    >
      <Search aria-hidden="true" className="size-4 shrink-0 text-gold-3" />
      <input
        type="text"
        className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[#8a8577] md:text-[15px]"
        {...props}
      />
      {hint && (
        <span className="hidden max-w-[60%] shrink-0 truncate text-mist text-sm sm:block">
          {hint}
        </span>
      )}
    </label>
  )
}
