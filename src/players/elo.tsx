import { ratingSystem } from '@/rating'
import { getScoreColor } from '@/rating/score-color'
import { cn } from '@/shared/utils'
import type { Player } from './player'

type Props = { player: Player; className?: string }

/** Losango na cor da faixa de Elo: cheio se calibrado, vazado se não. */
export function EloGem({ player, className }: Props) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'size-2.5 shrink-0 rotate-45 border-[1.5px] border-current',
        getScoreColor(player.rating.power),
        ratingSystem.isCalibrated(player.rating) && 'bg-current',
        className
      )}
    />
  )
}

/** Elo arredondado; a interrogação marca quem ainda está em calibração. */
export function EloValue({ player, className }: Props) {
  const calibrated = ratingSystem.isCalibrated(player.rating)
  return (
    <span
      title={
        calibrated ? undefined : 'Em calibração: ainda tem poucas partidas'
      }
      className={cn(
        'shrink-0 font-semibold tabular-nums',
        getScoreColor(player.rating.power),
        className
      )}
    >
      {Math.round(player.rating.power)}
      <span aria-hidden="true" className={calibrated ? 'invisible' : undefined}>
        ?
      </span>
    </span>
  )
}
