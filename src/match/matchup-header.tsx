import { useMemo } from 'react'
import { useTeamPlayers } from '@/app/store'
import type { Player } from '@/players/player'
import { ratingSystem, winProbability } from '@/rating'
import { cn } from '@/shared/utils'
import { type Side, TEAM_SIZE } from './balancing'
import { SIDE_LABEL } from './sides'

function present(team: (Player | null)[]): Player[] {
  return team.filter((player) => player !== null)
}

/** Placar do confronto: quantos faltam e, com os 10, a chance de cada lado. */
export function MatchupHeader({ className }: { className?: string }) {
  const blueTeam = useTeamPlayers('blue')
  const redTeam = useTeamPlayers('red')

  const { blue, red, odds } = useMemo(() => {
    const blue = present(blueTeam)
    const red = present(redTeam)
    const full = blue.length === TEAM_SIZE && red.length === TEAM_SIZE
    return {
      blue,
      red,
      odds: full ? winProbability(ratingSystem, blue, red) : null,
    }
  }, [blueTeam, redTeam])

  // Arredonda um lado só, para os dois sempre somarem 100
  const bluePercent = odds === null ? null : Math.round(odds * 100)
  const missing = TEAM_SIZE * 2 - blue.length - red.length

  return (
    <header className={cn('flex flex-col gap-3 xl:self-end', className)}>
      <div className="grid grid-cols-[auto_1fr_auto] items-end gap-4">
        <SideScore
          side="blue"
          value={
            bluePercent === null
              ? `${blue.length}/${TEAM_SIZE}`
              : `${bluePercent}%`
          }
        />
        <div className="pb-1 text-center">
          <h1 className="text-balance font-bold font-display text-gold-1 text-lg uppercase leading-tight tracking-wide sm:text-2xl">
            {odds === null ? 'Escale os jogadores' : verdict(odds)}
          </h1>
          <p className="mt-1 text-mist text-sm">
            {odds !== null
              ? 'Chance de vitória de cada lado'
              : missing === 1
                ? 'Falta 1 jogador'
                : `Faltam ${missing} jogadores`}
          </p>
        </div>
        <SideScore
          side="red"
          value={
            bluePercent === null
              ? `${red.length}/${TEAM_SIZE}`
              : `${100 - bluePercent}%`
          }
        />
      </div>

      <div
        aria-hidden="true"
        className="relative flex h-2.5 justify-between border border-gold-5 bg-black"
      >
        <div
          className="bg-linear-to-r from-side-blue/50 to-side-blue transition-[width] duration-500"
          style={{ width: `${bluePercent ?? blue.length * 10}%` }}
        />
        <div
          className="bg-linear-to-l from-side-red/50 to-side-red transition-[width] duration-500"
          style={{
            width: `${bluePercent === null ? red.length * 10 : 100 - bluePercent}%`,
          }}
        />
        {/* Marca dos 50%: mostra para onde a partida pende */}
        <div className="-translate-x-1/2 -translate-y-1/2 absolute top-1/2 left-1/2 size-3 rotate-45 border border-gold-3 bg-ink-1" />
      </div>
    </header>
  )
}

function SideScore({ side, value }: { side: Side; value: string }) {
  return (
    <p
      data-side={side}
      className="min-w-[3.2ch] font-bold font-display text-3xl text-side leading-none data-[side=red]:text-right sm:text-5xl xl:max-2xl:text-4xl"
    >
      <span className="sr-only">{SIDE_LABEL[side]}: </span>
      {value}
    </p>
  )
}

function verdict(blueOdds: number): string {
  const lead = Math.abs(blueOdds - 0.5)
  if (lead <= 0.03) return 'Partida equilibrada'
  const side = blueOdds > 0.5 ? 'azul' : 'vermelha'
  return lead <= 0.1 ? `Leve vantagem ${side}` : `Vantagem ${side}`
}
