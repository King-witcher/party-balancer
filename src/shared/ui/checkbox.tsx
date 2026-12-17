import { type ComponentProps, useEffect, useRef } from 'react'
import { cn } from '@/shared/utils'

type Props = Omit<ComponentProps<'input'>, 'type' | 'ref'> & {
  indeterminate?: boolean
}

export function Checkbox({ className, indeterminate = false, ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null)

  // `indeterminate` só existe como propriedade do DOM
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])

  return (
    <input
      ref={ref}
      type="checkbox"
      className={cn('hex-checkbox', className)}
      {...rest}
    />
  )
}
