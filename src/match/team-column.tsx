import { Pencil, X } from 'lucide-react'
import { type DragEvent, useState } from 'react'
import { toast } from 'sonner'
import {
  useAppActions,
  useAppStore,
  usePlayersList,
  useSelectedPlayerIds,
  useTeamPlayers,
} from '@/app/store'
import { EloValue } from '@/players/elo'
import { findPlayerByName, type Player } from '@/players/player'
import { pressableProps } from '@/shared/pressable'
import { Combobox } from '@/shared/ui/combobox'
import { IconButton } from '@/shared/ui/icon-button'
import { cn, errorMessage } from '@/shared/utils'
import { firstEmptySlot, type Side, type SlotRef } from './balancing'
import { getDragPayload, isPlayerDrag, setDragPayload } from './drag-and-drop'
import { ROLES, RoleIcon } from './roles'
import { SIDE_LABEL } from './sides'

type Props = { side: Side; className?: string }

export function TeamColumn({ side, className }: Props) {
  const team = useTeamPlayers(side)
  const nextIndex = useAppStore((s) => {
    const next = firstEmptySlot(s.teams)
    return next?.side === side ? next.index : null
  })

  const filled = team.filter((player) => player !== null)
  const average =
    filled.length === 0
      ? null
      : filled.reduce((sum, p) => sum + p.rating.power, 0) / filled.length

  return (
    <section
      data-side={side}
      aria-label={SIDE_LABEL[side]}
      // Nas três colunas, o cabeçalho e os slots ocupam as linhas da grade
      // da página (subgrid), para alinhar com o centro
      className={cn(
        'group/team flex min-h-0 flex-col gap-2 xl:grid xl:grid-rows-subgrid xl:gap-y-[normal]',
        className
      )}
    >
      <header className="flex flex-col justify-between gap-x-3 border-side/60 border-b-2 pb-2 max-sm:group-data-[side=red]/team:items-end sm:flex-row sm:items-baseline sm:group-data-[side=red]/team:flex-row-reverse xl:self-end">
        <h2 className="whitespace-nowrap font-bold font-display text-side text-sm uppercase tracking-wide sm:text-lg">
          {SIDE_LABEL[side]}
        </h2>
        <p className="text-mist text-sm">
          Elo médio{' '}
          <span className="font-semibold text-gold-1 tabular-nums">
            {average === null ? '–' : Math.round(average)}
          </span>
        </p>
      </header>

      <div className="flex min-h-0 flex-col gap-2">
        {team.map((player, index) => (
          <TeamSlot
            // biome-ignore lint/suspicious/noArrayIndexKey: o índice é a lane
            key={index}
            slot={{ side, index }}
            player={player}
            isNext={index === nextIndex}
          />
        ))}
      </div>
    </section>
  )
}

type SlotProps = { slot: SlotRef; player: Player | null; isNext: boolean }

function TeamSlot({ slot, player, isNext }: SlotProps) {
  const players = usePlayersList()
  const selectedIds = useSelectedPlayerIds()
  const { createPlayer, setSlot, swapSlots, selectPlayer } = useAppActions()
  const [isDragOver, setIsDragOver] = useState(false)

  // Quem não está escalado em outro slot, mais o jogador deste slot
  const options = players
    .filter((p) => p.id === player?.id || !selectedIds.includes(p.id))
    .sort((a, b) => b.rating.power - a.rating.power)
    .map((p) => ({
      id: p.id,
      label: p.name,
      detail: <EloValue player={p} />,
    }))

  function handleCreateOption(name: string) {
    // A lista de opções exclui quem já está escalado, então o nome digitado
    // pode já existir (inclusive com outra capitalização).
    const existing = findPlayerByName(players, name)
    if (existing) {
      if (existing.id !== player?.id && selectedIds.includes(existing.id)) {
        toast.error(`"${existing.name}" já está em um time.`)
        return
      }
      setSlot(slot, existing.id)
      return
    }

    try {
      setSlot(slot, createPlayer(name).id)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  function handleDrop(e: DragEvent) {
    setIsDragOver(false)
    const payload = getDragPayload(e)
    if (!payload) return
    e.preventDefault()
    if (payload.origin.kind === 'slot') {
      swapSlots(payload.origin, slot)
    } else {
      setSlot(slot, payload.playerId)
    }
  }

  const role = ROLES[slot.index].name

  return (
    <div
      onDragOver={(e) => {
        if (!isPlayerDrag(e)) return
        e.preventDefault()
        setIsDragOver(true)
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={cn(
        'group/slot relative flex min-h-16 flex-1 border border-gold-6 bg-linear-to-r from-side/25 to-60% to-ink-2 transition-colors',
        'group-data-[side=red]/team:flex-row-reverse group-data-[side=red]/team:bg-linear-to-l',
        'hover:border-gold-4 has-[[data-state=open]]:border-gold-3',
        !player && 'from-side/8',
        isNext && 'slot-next',
        isDragOver && 'border-side bg-side/20'
      )}
    >
      <Combobox
        options={options}
        value={player?.id ?? null}
        onChange={(id) => setSlot(slot, id)}
        onCreateOption={handleCreateOption}
        placeholder="Buscar ou cadastrar"
      >
        <div
          {...pressableProps}
          aria-label={
            player ? `${role}: ${player.name}. Trocar` : `${role}: escolher`
          }
          draggable={player !== null}
          onDragStart={(e) => {
            if (!player) return
            setDragPayload(e, {
              playerId: player.id,
              origin: { kind: 'slot', ...slot },
            })
          }}
          className="flex min-w-0 flex-1 select-none items-center gap-2.5 px-2.5 group-data-[side=red]/team:flex-row-reverse group-data-[side=red]/team:text-right sm:gap-3.5 sm:px-4"
        >
          <RoleIcon
            index={slot.index}
            className={cn('2xl:size-7', player ? 'text-gold-3' : 'text-gold-5')}
          />
          <span
            // Troca de jogador: o nome reaparece, deixando visível o que mudou
            key={player?.id ?? 'empty'}
            className="fade-in flex min-w-0 flex-1 animate-in flex-col duration-500"
          >
            <span className="text-mist text-xs">{role}</span>
            {player ? (
              <span className="truncate font-semibold text-gold-1 text-lg leading-snug 2xl:text-xl">
                {player.name}
              </span>
            ) : (
              <span className="truncate text-mist leading-snug">
                {isNext ? 'Próximo a entrar' : 'Escolher jogador'}
              </span>
            )}
            {player && (
              <EloValue
                player={player}
                className="text-sm leading-snug sm:hidden"
              />
            )}
          </span>
          {player && (
            <EloValue
              player={player}
              className="hidden text-lg sm:inline 2xl:text-xl"
            />
          )}
        </div>
      </Combobox>

      {player && (
        // Recolhidas até o slot receber o mouse ou o foco: sem elas, o Elo
        // fica rente à borda do card
        <div className="flex w-0 shrink-0 flex-col justify-center overflow-hidden transition-[width] focus-within:w-9 group-hover/slot:w-9 pointer-coarse:w-9">
          <IconButton
            icon={X}
            label={`Tirar ${player.name} do time`}
            onClick={() => setSlot(slot, null)}
            className="-outline-offset-2"
          />
          <IconButton
            icon={Pencil}
            label={`Editar ${player.name}`}
            onClick={() => selectPlayer(player.id)}
            className="-outline-offset-2"
          />
        </div>
      )}
    </div>
  )
}
