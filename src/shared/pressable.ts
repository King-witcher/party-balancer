import type { KeyboardEvent } from 'react'

/**
 * Faz uma `<div>` se comportar como botão. Usado nos elementos arrastáveis: o
 * Firefox não inicia o arrasto a partir de um `<button>`.
 */
export const pressableProps = {
  role: 'button',
  tabIndex: 0,
  onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.target !== e.currentTarget) return
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    e.currentTarget.click()
  },
} as const
