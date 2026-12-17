import type { ReactNode } from 'react'
import { cn } from '@/shared/utils'

type Role = { name: string; glyph: ReactNode }

/*
 * Ícones das lanes desenhados sobre o minimapa: a parte sólida é a região da
 * lane, a apagada é o resto do mapa.
 */
const TOP = 'M3 3h15l-4 4H7v7l-4 4z'
const BOTTOM = 'M21 21H6l4-4h7v-7l4-4z'

/** Na mesma ordem dos slots de um time. */
export const ROLES: readonly Role[] = [
  {
    name: 'Top',
    glyph: (
      <>
        <path d={TOP} />
        <path d={BOTTOM} opacity={0.35} />
      </>
    ),
  },
  {
    name: 'Jungle',
    glyph: (
      <>
        <path d="M12 22c-2.6-4.6-2.4-11.4 0-20 2.4 8.6 2.6 15.4 0 20z" />
        <path d="M9.2 20.5C5.2 17.4 3 12.6 3 6c3.8 2.8 5.9 7.6 6.2 14.5z" />
        <path d="M14.8 20.5C18.8 17.4 21 12.6 21 6c-3.8 2.8-5.9 7.6-6.2 14.5z" />
      </>
    ),
  },
  {
    name: 'Mid',
    glyph: (
      <>
        <path d="M3 21v-4.5L16.5 3H21v4.5L7.5 21z" />
        <path d="M3 3h9L8.5 6.5H6.5v2L3 12z" opacity={0.35} />
        <path d="M21 21h-9l3.5-3.5h2v-2L21 12z" opacity={0.35} />
      </>
    ),
  },
  {
    name: 'ADC',
    glyph: (
      <>
        <path d={BOTTOM} />
        <path d={TOP} opacity={0.35} />
      </>
    ),
  },
  {
    name: 'Support',
    glyph: (
      <>
        <path d="M12 8.5l3 2.5-1.4 8L12 21.5 10.4 19 9 11z" />
        <path d="M9.5 3h5L12 6.5z" />
        <path d="M1.5 7H8l1.5 2.5-3.2 1 .6 4z" />
        <path d="M22.5 7H16l-1.5 2.5 3.2 1-.6 4z" />
      </>
    ),
  },
]

export function RoleIcon({
  index,
  className,
}: {
  index: number
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn('size-6 shrink-0', className)}
    >
      {ROLES[index].glyph}
    </svg>
  )
}
