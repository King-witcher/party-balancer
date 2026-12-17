import { Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useAppActions, useTeamPlayers } from '@/app/store'
import type { Player, PlayerId } from '@/players/player'
import { applyMatchResult, ratingSystem } from '@/rating'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog'
import { cn, errorMessage } from '@/shared/utils'
import { SIDES, type Side } from './balancing'
import { SIDE_LABEL } from './sides'

type Props = { disabled?: boolean; className?: string }

export function ResultDialog({ disabled, className }: Props) {
  const [open, setOpen] = useState(false)
  const [winner, setWinner] = useState<Side | null>(null)
  const { recordResult } = useAppActions()
  const blue = useTeamPlayers('blue')
  const red = useTeamPlayers('red')

  function handleOpenChange(isOpen: boolean) {
    setOpen(isOpen)
    if (!isOpen) setWinner(null)
  }

  function handleConfirm() {
    if (!winner) return
    try {
      recordResult(winner)
    } catch (error) {
      toast.error(`Falha ao registrar o resultado: ${errorMessage(error)}`)
      return
    }
    toast.success(`Vitória do ${SIDE_LABEL[winner]} registrada.`)
    handleOpenChange(false)
  }

  /** Elo de cada jogador depois da partida, se `winner` vencer. */
  const after = useMemo(() => {
    const result = new Map<PlayerId, number>()
    if (!open || !winner) return result
    const teams = { blue: filled(blue), red: filled(red) }
    const loser: Side = winner === 'blue' ? 'red' : 'blue'
    for (const p of applyMatchResult(
      ratingSystem,
      teams[winner],
      teams[loser]
    )) {
      result.set(p.id, p.rating.power)
    }
    return result
  }, [open, winner, blue, red])

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button disabled={disabled} className={className}>
          <Trophy />
          Resultado
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Quem venceu?</DialogTitle>
          <DialogDescription>
            Escolha o lado vencedor para ver como fica o Elo de cada jogador.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          {SIDES.map((side) => (
            <button
              key={side}
              type="button"
              data-side={side}
              aria-pressed={winner === side}
              onClick={() => setWinner(side)}
              className={cn(
                'flex min-w-0 flex-col gap-3 border border-gold-6 bg-linear-to-b from-side/15 to-70% to-transparent p-3 text-left transition-colors hover:border-side sm:p-4',
                winner === side && 'border-side from-side/35',
                winner !== null && winner !== side && 'from-side/5'
              )}
            >
              <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-bold font-display text-side uppercase tracking-wide">
                  {SIDE_LABEL[side]}
                </span>
                <span className="text-mist text-sm">
                  {winner === null
                    ? ''
                    : winner === side
                      ? 'Vitória'
                      : 'Derrota'}
                </span>
              </span>
              <span className="flex flex-col gap-1.5">
                {filled(side === 'blue' ? blue : red).map((player) => (
                  <PlayerDelta
                    key={player.id}
                    player={player}
                    after={after.get(player.id) ?? null}
                  />
                ))}
              </span>
            </button>
          ))}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => handleOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={winner === null}
            onClick={handleConfirm}
          >
            Registrar vitória
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PlayerDelta({
  player,
  after,
}: {
  player: Player
  after: number | null
}) {
  const before = Math.round(player.rating.power)
  // Diferença entre os valores arredondados, para a conta bater na tela
  const delta = after === null ? null : Math.round(after) - before

  return (
    <span className="flex flex-wrap items-baseline justify-between gap-x-2">
      <span className="min-w-0 truncate text-gold-1">{player.name}</span>
      <span className="shrink-0 text-mist tabular-nums">
        {delta === null ? before : before + delta}
        <span
          className={cn(
            'inline-block w-[4.5ch] text-right font-semibold',
            delta !== null &&
              (delta >= 0 ? 'text-tier-emerald' : 'text-side-red')
          )}
        >
          {delta === null ? '' : delta >= 0 ? `+${delta}` : `−${-delta}`}
        </span>
      </span>
    </span>
  )
}

function filled(team: (Player | null)[]): Player[] {
  return team.filter((player) => player !== null)
}
