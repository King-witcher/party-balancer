import { CircleCheck, CircleHelp } from 'lucide-react'
import type { ComponentProps } from 'react'
import { setDragPayload } from '@/match/drag-and-drop'
import { ratingSystem } from '@/rating'
import { getScoreColor } from '@/rating/score-color'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'
import type { Player } from './player'

type Props = ComponentProps<'div'> & {
  player: Player
}

export function PlayerCard({ player, ...rest }: Props) {
  const imprecise = !ratingSystem.isCalibrated(player.rating)

  return (
    <div
      {...rest}
      draggable
      onDragStart={(e) =>
        setDragPayload(e, {
          playerId: player.id,
          origin: { kind: 'sidebar' },
        })
      }
      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-border bg-card shadow-sm cursor-grab active:cursor-grabbing hover:border-muted-foreground/30 hover:shadow transition-all select-none"
    >
      <span className="text-sm font-medium truncate">{player.name}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        <span
          className={`text-xs font-semibold tabular-nums ${getScoreColor(player.rating.power)}`}
        >
          {Math.round(player.rating.power)}
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              {imprecise ? (
                <CircleHelp size={13} className="text-amber-400" />
              ) : (
                <CircleCheck size={13} className="text-green-500" />
              )}
            </span>
          </TooltipTrigger>
          <TooltipContent>
            {imprecise
              ? 'Ranking ainda impreciso — poucas partidas registradas'
              : 'Ranking calibrado'}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}
