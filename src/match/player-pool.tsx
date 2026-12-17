import { Eraser, Pencil, Plus } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { type DragEvent, type ReactNode, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  useAppActions,
  usePlayersList,
  useSelectedPlayerIds,
  useTeams,
} from '@/app/store'
import { EloGem, EloValue } from '@/players/elo'
import { findPlayerByName, type Player } from '@/players/player'
import { pressableProps } from '@/shared/pressable'
import { Button } from '@/shared/ui/button'
import { IconButton } from '@/shared/ui/icon-button'
import { SearchField } from '@/shared/ui/search-field'
import { cn, errorMessage, matchesSearch } from '@/shared/utils'
import { AiTeamBuilder } from './ai-team-builder'
import { firstEmptySlot } from './balancing'
import { getDragPayload, isPlayerDrag, setDragPayload } from './drag-and-drop'

/** Jogadores fora dos times, prontos para escalar. */
export function PlayerPool({ className }: { className?: string }) {
  const players = usePlayersList()
  const teams = useTeams()
  const selectedIds = useSelectedPlayerIds()
  const { createPlayer, setSlot, clearTeams } = useAppActions()
  const [search, setSearch] = useState('')
  const [isDragOver, setIsDragOver] = useState(false)

  const nextSlot = firstEmptySlot(teams)
  const name = search.trim()
  const exact = name ? findPlayerByName(players, name) : undefined

  const available = useMemo(
    () =>
      players
        .filter((p) => !selectedIds.includes(p.id))
        .filter((p) => matchesSearch(p.name, search))
        .sort(
          (a, b) =>
            // Na busca, quem começa com o texto digitado vem primeiro
            searchRank(a, search) - searchRank(b, search) ||
            b.rating.power - a.rating.power
        ),
    [players, selectedIds, search]
  )

  // Quem o Enter escala: o primeiro da lista
  const target = name ? available[0] : undefined

  function pick(player: Player) {
    if (!nextSlot) {
      toast.info('Os dois times já estão completos.', {
        description: `Arraste ${player.name} para um slot para substituir alguém.`,
      })
      return
    }
    setSlot(nextSlot, player.id)
    setSearch('')
  }

  function create() {
    try {
      const player = createPlayer(name)
      if (nextSlot) setSlot(nextSlot, player.id)
      else toast.success(`${player.name} foi cadastrado na base.`)
      setSearch('')
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  const canCreate = name !== '' && !exact

  function handleEnter() {
    if (target) pick(target)
    else if (canCreate) create()
  }

  // Soltar aqui um jogador que estava em um slot o tira do time
  function handleDrop(e: DragEvent) {
    e.preventDefault()
    setIsDragOver(false)
    const payload = getDragPayload(e)
    if (payload?.origin.kind === 'slot') setSlot(payload.origin, null)
  }

  return (
    <section
      aria-label="Jogadores disponíveis"
      onDrop={handleDrop}
      onDragOver={(e) => {
        if (!isPlayerDrag(e)) return
        e.preventDefault()
        setIsDragOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsDragOver(false)
        }
      }}
      className={cn(
        'flex min-h-0 flex-col gap-3 border border-gold-6 bg-ink-1/50 p-3 transition-colors sm:p-4',
        isDragOver && 'border-gold-3 bg-gold-7/40',
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          aria-label="Buscar ou cadastrar jogador"
          placeholder="Buscar ou cadastrar jogador"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleEnter()}
          className="min-w-56 flex-1"
          hint={
            target ? (
              <>
                <Key>Enter</Key> escala{' '}
                <strong className="font-semibold text-gold-1">
                  {target.name}
                </strong>
              </>
            ) : (
              canCreate && (
                <>
                  <Key>Enter</Key> cadastra{nextSlot && ' e escala'}
                </>
              )
            )
          }
        />
        <AiTeamBuilder />
        <Button
          variant="ghost"
          disabled={selectedIds.length === 0}
          onClick={clearTeams}
          className="px-3"
        >
          <Eraser />
          Limpar times
        </Button>
      </div>

      {available.length > 0 || canCreate ? (
        <ul className="-m-1 grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2 overflow-y-auto p-1">
          {available.map((player) => (
            <PoolCard
              key={player.id}
              player={player}
              isTarget={player === target}
              onPick={() => pick(player)}
            />
          ))}
          {canCreate && (
            <li>
              <button
                type="button"
                onClick={create}
                className="flex h-14 w-full items-center gap-3 border border-gold-5 border-dashed px-3.5 text-left text-gold-3 transition-colors hover:border-gold-3 hover:text-gold-1"
              >
                <Plus className="size-4 shrink-0" />
                <span className="min-w-0 truncate">Cadastrar "{name}"</span>
              </button>
            </li>
          )}
        </ul>
      ) : (
        <div className="grid flex-1 place-content-center gap-3 py-10 text-center">
          {players.length === 0 ? (
            <>
              <p className="font-bold font-display text-gold-2 text-lg">
                Nenhum jogador cadastrado
              </p>
              <p className="max-w-sm text-mist">
                Digite um nome na busca e aperte Enter, ou{' '}
                <Link
                  to="/players"
                  className="text-gold-3 underline underline-offset-4 hover:text-gold-1"
                >
                  importe uma base existente
                </Link>
                .
              </p>
            </>
          ) : (
            <p className="text-mist">
              {exact
                ? `${exact.name} já está em um time.`
                : 'Todos os jogadores estão nos times.'}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

/** 0 para o nome exato, 1 para quem começa com a busca, 2 para o resto. */
function searchRank(player: Player, search: string): number {
  const name = player.name.toLowerCase()
  const query = search.trim().toLowerCase()
  if (query === '' || name === query) return 0
  return name.startsWith(query) ? 1 : 2
}

function PoolCard({
  player,
  isTarget,
  onPick,
}: {
  player: Player
  isTarget: boolean
  onPick: () => void
}) {
  const { selectPlayer } = useAppActions()

  return (
    <li className="group/card relative">
      <div
        {...pressableProps}
        draggable
        onClick={onPick}
        onDragStart={(e) =>
          setDragPayload(e, {
            playerId: player.id,
            origin: { kind: 'sidebar' },
          })
        }
        className={cn(
          'flex h-14 select-none items-center gap-3 border border-gold-6 bg-linear-to-b from-ink-4/80 to-ink-2 px-3.5 transition-[border-color,box-shadow]',
          'group-hover/card:border-gold-3 group-hover/card:shadow-[0_0_12px_rgb(200_155_60/0.25)]',
          isTarget && 'border-hex-2'
        )}
      >
        <EloGem player={player} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-gold-1 leading-tight">
            {player.name}
          </span>
          <EloValue player={player} className="text-sm leading-tight" />
        </span>
      </div>
      <IconButton
        icon={Pencil}
        label={`Editar ${player.name}`}
        onClick={() => selectPlayer(player.id)}
        // Sem espaço reservado: aparece por cima do fim do nome
        className="absolute inset-y-0 right-1.5 my-auto bg-ink-4 opacity-0 focus-visible:opacity-100 group-hover/card:opacity-100 pointer-coarse:opacity-100"
      />
    </li>
  )
}

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="border border-gold-5 bg-ink-4 px-1.5 py-px font-sans text-gold-2 text-xs">
      {children}
    </kbd>
  )
}
