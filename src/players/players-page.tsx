import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Pencil,
  Plus,
  Scale,
  Trash2,
  Upload,
} from 'lucide-react'
import { format } from 'date-fns'
import { type ReactNode, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  useAppActions,
  usePlayersList,
  useSelectedPlayerIds,
} from '@/app/store'
import { ratingSystem } from '@/rating'
import { downloadFile, pickFile } from '@/shared/files'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { IconButton } from '@/shared/ui/icon-button'
import { SearchField } from '@/shared/ui/search-field'
import { cn, errorMessage, matchesSearch } from '@/shared/utils'
import { daysSince, formatDuration, formatElapsed } from './activity'
import { EloGem, EloValue } from './elo'
import { findPlayerByName, type Player, type PlayerId } from './player'
import { fileSerializer } from './serialization'

/** Filtros de inatividade: dias mínimos sem jogar. */
const INACTIVITY_FILTERS = [0, 30, 60, 90, 180] as const

type SortKey = 'name' | 'power' | 'inactive' | 'age'
type Sort = { key: SortKey; descending: boolean }

type Row = {
  player: Player
  rank: number
  inactiveDays: number
  /** `null` quando a data de cadastro é desconhecida. */
  ageDays: number | null
}

const SORT_VALUE: Record<SortKey, (row: Row) => number | string> = {
  name: (row) => row.player.name.toLowerCase(),
  power: (row) => row.player.rating.power,
  inactive: (row) => row.inactiveDays,
  // Cadastro desconhecido é anterior a todos os conhecidos
  age: (row) => row.ageDays ?? Number.POSITIVE_INFINITY,
}

/** Gestão da base: ranking, atividade de cada jogador e limpeza em massa. */
export function PlayersPage() {
  const players = usePlayersList()
  const inMatch = useSelectedPlayerIds()
  const {
    createPlayer,
    replacePlayers,
    deletePlayers,
    normalizeRatings,
    selectPlayer,
  } = useAppActions()

  const [search, setSearch] = useState('')
  const [minInactive, setMinInactive] = useState(0)
  const [sort, setSort] = useState<Sort>({ key: 'power', descending: true })
  const [checked, setChecked] = useState<ReadonlySet<PlayerId>>(new Set())
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [pendingImport, setPendingImport] = useState<Player[] | null>(null)

  const rows = useMemo(() => {
    const now = new Date()
    return [...players]
      .sort((a, b) => b.rating.power - a.rating.power)
      .map(
        (player, index): Row => ({
          player,
          rank: index + 1,
          inactiveDays: daysSince(player.date, now),
          ageDays: player.createdAt ? daysSince(player.createdAt, now) : null,
        })
      )
  }, [players])

  const visible = useMemo(() => {
    const value = SORT_VALUE[sort.key]
    const direction = sort.descending ? -1 : 1
    return rows
      .filter((row) => row.inactiveDays >= minInactive)
      .filter((row) => matchesSearch(row.player.name, search))
      .sort((a, b) => {
        const [x, y] = [value(a), value(b)]
        return x < y ? -direction : x > y ? direction : a.rank - b.rank
      })
  }, [rows, minInactive, search, sort])

  // A seleção sobrevive a trocas de busca e filtro, mas não a exclusões
  const selected = useMemo(
    () => rows.filter((row) => checked.has(row.player.id)),
    [rows, checked]
  )
  const visibleSelected = visible.filter((row) => checked.has(row.player.id))
  const hiddenSelected = selected.length - visibleSelected.length
  const allVisibleSelected =
    visible.length > 0 && visibleSelected.length === visible.length

  function toggle(id: PlayerId, on: boolean) {
    setChecked((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function toggleAllVisible(on: boolean) {
    setChecked((current) => {
      const next = new Set(current)
      for (const row of visible) {
        if (on) next.add(row.player.id)
        else next.delete(row.player.id)
      }
      return next
    })
  }

  function handleSort(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, descending: !current.descending }
        : // Texto começa em ordem alfabética; números, pelo maior
          { key, descending: key !== 'name' }
    )
  }

  const newName = search.trim()
  const canCreate = newName !== '' && !findPlayerByName(players, newName)

  function handleCreate() {
    try {
      const player = createPlayer(newName)
      toast.success(`${player.name} foi cadastrado.`)
      setSearch('')
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  async function handleImport() {
    try {
      const file = await pickFile('.json')
      if (file === null) return
      const imported = fileSerializer.deserialize(file)
      // Importar substitui a base: com jogadores cadastrados, pede confirmação
      if (players.length > 0) setPendingImport(imported)
      else applyImport(imported)
    } catch (error) {
      toast.error(`Falha ao importar: ${errorMessage(error)}`)
    }
  }

  function applyImport(imported: Player[]) {
    replacePlayers(imported)
    setPendingImport(null)
    setChecked(new Set())
    toast.success(`${countPlayers(imported.length)} na base.`)
  }

  function exportPlayers(list: Player[], filename: string) {
    downloadFile(filename, fileSerializer.serialize(list))
  }

  function handleNormalize() {
    const diff = normalizeRatings()
    toast.success(
      Math.abs(diff) < 0.005
        ? 'A média já estava em 1500.'
        : `Média de volta a 1500: ${diff > 0 ? '−' : '+'}${Math.abs(diff).toFixed(2)} de Elo para cada jogador.`
    )
  }

  async function handleCopyRanking() {
    const lines = rows.map(
      ({ player, rank }) =>
        `#${rank}: ${player.name} - ${Math.round(player.rating.power)}${ratingSystem.isCalibrated(player.rating) ? '' : ' (?)'}`
    )
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
    } catch {
      toast.error('Não foi possível copiar para a área de transferência.')
      return
    }
    toast.success('Ranking copiado.')
  }

  function handleDelete() {
    deletePlayers(selected.map((row) => row.player.id))
    toast.success(
      selected.length === 1
        ? `${selected[0].player.name} foi excluído.`
        : `${selected.length} jogadores foram excluídos.`
    )
    setChecked(new Set())
    setConfirmingDelete(false)
  }

  const hasPlayers = players.length > 0

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 sm:p-6 lg:h-[calc(100dvh-3.5rem)]">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="font-bold font-display text-2xl text-gold-1 uppercase tracking-wide">
            Jogadores
          </h1>
          <p className="text-mist">
            {hasPlayers
              ? `${countPlayers(players.length)} na base`
              : 'A base está vazia'}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          <ToolbarButton
            icon={<Scale />}
            disabled={!hasPlayers}
            onClick={handleNormalize}
            title="Desloca o Elo de todos por igual para a média voltar a 1500"
          >
            Normalizar
          </ToolbarButton>
          <ToolbarButton
            icon={<Copy />}
            disabled={!hasPlayers}
            onClick={handleCopyRanking}
          >
            Copiar ranking
          </ToolbarButton>
          <ToolbarButton icon={<Upload />} onClick={handleImport}>
            Importar
          </ToolbarButton>
          <ToolbarButton
            icon={<Download />}
            disabled={!hasPlayers}
            onClick={() => exportPlayers(players, 'players.json')}
          >
            Exportar
          </ToolbarButton>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <SearchField
          aria-label="Buscar ou cadastrar jogador"
          placeholder="Buscar ou cadastrar jogador"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && canCreate && handleCreate()}
          className="min-w-56 max-w-sm flex-1"
        />
        {canCreate && (
          <Button variant="link" className="px-0" onClick={handleCreate}>
            <Plus />
            Cadastrar "{newName}"
          </Button>
        )}

        <fieldset className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
          <legend className="float-left text-mist">Dias sem jogar</legend>
          <div className="flex border border-gold-5">
            {INACTIVITY_FILTERS.map((days) => (
              <button
                key={days}
                type="button"
                aria-pressed={minInactive === days}
                onClick={() => setMinInactive(days)}
                className="border-gold-5 not-first:border-l px-3 py-1.5 text-gold-2 tabular-nums transition-colors hover:bg-ink-4 hover:text-gold-1 aria-pressed:bg-gold-6 aria-pressed:font-semibold aria-pressed:text-gold-1"
              >
                {days === 0 ? 'Todos' : `${days}+`}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="min-h-64 flex-1 overflow-auto border border-gold-6 bg-ink-1/50">
        {visible.length > 0 ? (
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-ink-2 shadow-[0_1px_0_var(--color-gold-6)]">
              <tr>
                <th className="w-12 py-2.5 pl-4">
                  <Checkbox
                    aria-label="Selecionar todos os jogadores listados"
                    checked={allVisibleSelected}
                    indeterminate={
                      visibleSelected.length > 0 && !allVisibleSelected
                    }
                    onChange={(e) => toggleAllVisible(e.target.checked)}
                    className="align-middle"
                  />
                </th>
                <th className="px-3 font-normal text-mist">#</th>
                <SortHeader id="name" sort={sort} onSort={handleSort}>
                  Jogador
                </SortHeader>
                <SortHeader id="power" sort={sort} onSort={handleSort} numeric>
                  Elo
                </SortHeader>
                <SortHeader id="inactive" sort={sort} onSort={handleSort}>
                  Última atividade
                </SortHeader>
                <SortHeader id="age" sort={sort} onSort={handleSort}>
                  Idade do cadastro
                </SortHeader>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {visible.map(({ player, rank, inactiveDays, ageDays }) => {
                const isChecked = checked.has(player.id)
                return (
                  <tr
                    key={player.id}
                    className={cn(
                      'group/row border-gold-7 border-t transition-colors hover:bg-ink-4/60',
                      isChecked && 'bg-gold-6/30'
                    )}
                  >
                    <td className="py-2 pl-4">
                      <Checkbox
                        aria-label={`Selecionar ${player.name}`}
                        checked={isChecked}
                        onChange={(e) => toggle(player.id, e.target.checked)}
                        className="align-middle"
                      />
                    </td>
                    <td className="px-3 text-mist tabular-nums">{rank}</td>
                    <td className="w-full min-w-44 max-w-0 px-3">
                      <span className="flex items-center gap-3">
                        <EloGem player={player} />
                        <span className="truncate font-medium text-gold-1">
                          {player.name}
                        </span>
                        {inMatch.includes(player.id) && (
                          <span className="shrink-0 text-hex-2 text-sm">
                            Na partida
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-3 text-right">
                      <EloValue player={player} />
                    </td>
                    <td
                      className="whitespace-nowrap px-3 text-gold-2"
                      title={format(player.date, 'dd/MM/yyyy')}
                    >
                      {formatElapsed(inactiveDays)}
                    </td>
                    <td
                      className="whitespace-nowrap px-3 text-gold-2"
                      title={
                        player.createdAt
                          ? `Cadastrado em ${format(player.createdAt, 'dd/MM/yyyy')}`
                          : 'Cadastrado antes de o app gravar essa data'
                      }
                    >
                      {ageDays === null ? (
                        <span className="text-mist">Desconhecida</span>
                      ) : (
                        formatDuration(ageDays)
                      )}
                    </td>
                    <td className="pr-2">
                      <IconButton
                        icon={Pencil}
                        label={`Editar ${player.name}`}
                        onClick={() => selectPlayer(player.id)}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : (
          <div className="grid h-full place-content-center gap-2 p-10 text-center">
            <p className="font-bold font-display text-gold-2 text-lg">
              {!hasPlayers
                ? 'Nenhum jogador cadastrado'
                : 'Nenhum jogador nesse filtro'}
            </p>
            <p className="max-w-sm text-mist">
              {!hasPlayers
                ? 'Digite um nome na busca e aperte Enter, ou importe um arquivo exportado antes.'
                : canCreate
                  ? `Aperte Enter para cadastrar "${newName}".`
                  : 'Mude a busca ou os dias sem jogar.'}
            </p>
          </div>
        )}
      </div>

      {selected.length > 0 && (
        <div className="hex-frame sticky bottom-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <p className="mr-auto text-gold-1">
            <strong className="font-semibold">
              {selected.length === 1
                ? '1 selecionado'
                : `${selected.length} selecionados`}
            </strong>
            {hiddenSelected > 0 && (
              <span className="text-mist">
                {' '}
                ({hiddenSelected} fora do filtro atual)
              </span>
            )}
          </p>
          <Button variant="ghost" onClick={() => setChecked(new Set())}>
            Limpar seleção
          </Button>
          <Button
            onClick={() =>
              exportPlayers(
                selected.map((row) => row.player),
                'players-selecionados.json'
              )
            }
          >
            <Download />
            Exportar seleção
          </Button>
          <Button
            variant="destructive"
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 />
            Excluir
          </Button>
        </div>
      )}

      <Dialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selected.length === 1
                ? 'Excluir 1 jogador?'
                : `Excluir ${selected.length} jogadores?`}
            </DialogTitle>
            <DialogDescription>
              Eles saem da base e dos times, e o Elo deles se perde. Para
              guardar uma cópia, exporte a seleção antes.
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-56 overflow-y-auto border border-gold-6 bg-black/40 px-4 py-2">
            {selected.map(({ player, inactiveDays }) => (
              <li
                key={player.id}
                className="flex items-baseline justify-between gap-4 py-1"
              >
                <span className="min-w-0 truncate text-gold-1">
                  {player.name}
                </span>
                <span className="shrink-0 text-mist text-sm">
                  {inactiveDays < 1
                    ? 'ativo hoje'
                    : `sem jogar ${formatElapsed(inactiveDays)}`}
                </span>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmingDelete(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingImport !== null}
        onOpenChange={(open) => !open && setPendingImport(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Substituir a base?</DialogTitle>
            <DialogDescription>
              O arquivo tem {countPlayers(pendingImport?.length ?? 0)}. Importar
              apaga os {players.length} atuais e coloca os do arquivo no lugar.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingImport(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => pendingImport && applyImport(pendingImport)}
            >
              Substituir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}

function countPlayers(count: number): string {
  return count === 1 ? '1 jogador' : `${count} jogadores`
}

function ToolbarButton({
  icon,
  children,
  ...rest
}: {
  icon: ReactNode
  children: ReactNode
  disabled?: boolean
  title?: string
  onClick: () => void
}) {
  return (
    <Button variant="ghost" className="px-3" {...rest}>
      {icon}
      {children}
    </Button>
  )
}

function SortHeader({
  id,
  sort,
  onSort,
  numeric = false,
  children,
}: {
  id: SortKey
  sort: Sort
  onSort: (key: SortKey) => void
  numeric?: boolean
  children: ReactNode
}) {
  const active = sort.key === id
  const Arrow = sort.descending ? ArrowDown : ArrowUp

  return (
    <th
      aria-sort={
        active ? (sort.descending ? 'descending' : 'ascending') : undefined
      }
      className={cn('px-3 font-normal', numeric && 'text-right')}
    >
      <button
        type="button"
        onClick={() => onSort(id)}
        className={cn(
          'inline-flex items-center gap-1 whitespace-nowrap py-2.5 text-mist transition-colors hover:text-gold-1',
          active && 'font-semibold text-gold-1',
          numeric && 'flex-row-reverse'
        )}
      >
        {children}
        <Arrow className={cn('size-3.5', !active && 'invisible')} />
      </button>
    </th>
  )
}
