import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

const NAV = [
  { to: '/', label: 'Partida' },
  { to: '/players', label: 'Jogadores' },
] as const

/**
 * Barra superior do cliente e área da tela atual. As telas que ocupam
 * exatamente a janela descontam a altura da barra (`h-14`).
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="hex-backdrop flex min-h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-stretch gap-4 border-gold-6 border-b bg-ink-1/70 px-4 sm:gap-10 lg:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <svg viewBox="0 0 32 32" aria-hidden="true" className="size-7">
            <path
              d="M16 1 31 16 16 31 1 16Z"
              className="fill-ink-1 stroke-2 stroke-gold-4"
            />
            <path d="M15 7v18L6 16Z" className="fill-side-blue" />
            <path d="M17 7v18l9-9Z" className="fill-side-red" />
          </svg>
          <span className="hidden font-bold font-display text-gold-3 text-lg uppercase tracking-widest sm:inline">
            Perso Justa
          </span>
        </Link>

        <nav aria-label="Principal" className="flex items-stretch gap-1">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: true }}
              className="group relative flex items-center px-4 font-bold font-display text-gold-2 text-sm uppercase tracking-widest transition-colors hover:text-gold-1 data-[status=active]:text-gold-1"
            >
              {item.label}
              {/* Marca da aba atual: fio dourado com a ponta virada para baixo */}
              <span className="absolute inset-x-2 bottom-0 hidden h-0.5 bg-linear-to-r from-transparent via-gold-3 to-transparent group-data-[status=active]:block" />
              <span className="-translate-x-1/2 absolute bottom-0 left-1/2 hidden size-0 border-x-[5px] border-x-transparent border-b-[5px] border-b-gold-3 group-data-[status=active]:block" />
            </Link>
          ))}
        </nav>
      </header>

      {children}
    </div>
  )
}
