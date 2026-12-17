import type { DragEvent } from 'react'
import { toast } from 'sonner'
import {
  useAppActions,
  useAppStore,
  usePlayersList,
  useSelectedPlayerIds,
} from '@/app/store'
import { findPlayerByName, type PlayerId } from '@/players/player'
import { getScoreColor } from '@/rating/score-color'
import { Combobox } from '@/shared/ui/combobox'
import type { Side, Slot, SlotRef } from './balancing'
import { getDragPayload, isPlayerDrag, setDragPayload } from './drag-and-drop'

interface Props {
  side: Side
}

export function TeamSlots({ side }: Props) {
  const team = useAppStore((s) => s.teams[side])

  return (
    <div className="flex flex-col gap-3">
      {team.map((playerId, index) => (
        <TeamSlot
          // biome-ignore lint/suspicious/noArrayIndexKey: Does not change order
          key={`${side}-${index}`}
          slot={{ side, index }}
          playerId={playerId}
        />
      ))}
    </div>
  )
}

function TeamSlot({ slot, playerId }: { slot: SlotRef; playerId: Slot }) {
  const players = usePlayersList()
  const selectedIds = useSelectedPlayerIds()
  const currentPlayer = useAppStore((s) =>
    playerId === null ? null : (s.players[playerId] ?? null)
  )
  const { createPlayer, setSlot, swapSlots, selectPlayer } = useAppActions()

  // Quem não está escalado em outro slot, mais o jogador deste slot
  const options = players
    .filter((p) => p.id === playerId || !selectedIds.includes(p.id))
    .map((p) => ({ id: p.id, label: p.name }))

  function assign(id: PlayerId | null) {
    setSlot(slot, id)
  }

  function handleCreateOption(name: string) {
    // A lista de opções exclui quem já está escalado, então o nome digitado
    // pode já existir (inclusive com outra capitalização).
    const existing = findPlayerByName(players, name)
    if (existing) {
      if (existing.id !== playerId && selectedIds.includes(existing.id)) {
        toast.error(`"${existing.name}" já está escalado.`)
        return
      }
      assign(existing.id)
      return
    }

    try {
      assign(createPlayer(name).id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    }
  }

  function handleDrop(e: DragEvent) {
    const payload = getDragPayload(e)
    if (!payload) return
    e.preventDefault()
    if (payload.origin.kind === 'slot') {
      swapSlots(payload.origin, slot)
    } else {
      setSlot(slot, payload.playerId)
    }
  }

  return (
    <div
      data-team={slot.side}
      className="flex gap-2 items-center data-[team=red]:flex-row-reverse"
    >
      <Combobox
        options={options}
        value={playerId ?? ''}
        onCreateOption={handleCreateOption}
        buttonProps={{
          draggable: playerId !== null,
          onDragStart: (e) => {
            if (playerId === null) return
            setDragPayload(e, {
              playerId,
              origin: { kind: 'slot', side: slot.side, index: slot.index },
            })
          },
          onDragOver: (e) => {
            if (isPlayerDrag(e)) e.preventDefault()
          },
          onDrop: handleDrop,
          onClick: () => {
            if (playerId !== null) selectPlayer(playerId)
          },
        }}
        onChange={assign}
      />
      <span
        className={`w-[40px] font-semibold text-end ${currentPlayer ? getScoreColor(currentPlayer.rating.power, 'text-foreground/80') : ''}`}
      >
        {currentPlayer ? Math.round(currentPlayer.rating.power) : ''}
      </span>
    </div>
  )
}
