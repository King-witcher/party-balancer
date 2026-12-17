import type { LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/shared/utils'
import { Button } from './button'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip'

type Props = Omit<ComponentProps<typeof Button>, 'children' | 'aria-label'> & {
  icon: LucideIcon
  /** Nome acessível do botão; também é o texto da dica. */
  label: string
}

/** Botão só com ícone, sempre acompanhado de uma dica com o que ele faz. */
export function IconButton({
  icon: Icon,
  label,
  className,
  variant = 'ghost',
  ...rest
}: Props) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size="icon"
          aria-label={label}
          className={cn('size-8', className)}
          {...rest}
        >
          <Icon />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
