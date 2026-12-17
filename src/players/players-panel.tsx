import {
  Copy,
  Download,
  Scale,
  Search,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react'
import { type DragEvent, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  useAppActions,
  usePlayersList,
  useSelectedPlayerIds,
} from '@/app/store'
import { getDragPayload, isPlayerDrag } from '@/match/drag-and-drop'
import { ratingSystem } from '@/rating'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'
import { downloadFile, pickFile } from '@/shared/files'
import { PlayerCard } from './player-card'
import { fileSerializer } from './serialization'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function PlayersPanel() {
  const players = usePlayersList()
  const selectedIds = useSelectedPlayerIds()
  const {
    createPlayer,
    replacePlayers,
    normalizeRatings,
    selectPlayer,
    setSlot,
  } = useAppActions()

  const [isDragOver, setIsDragOver] = useState(false)
  const [search, setSearch] = useState('')
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false)

  async function importPlayers() {
    try {
      const file = await pickFile('.json')
      replacePlayers(fileSerializer.deserialize(file))
    } catch (error) {
      toast.error(`Falha ao importar jogadores: ${errorMessage(error)}`, {
        closeButton: true,
      })
      return
    }
    toast.success('Jogadores importados com sucesso!', { closeButton: true })
  }

  function exportPlayers() {
    downloadFile('players.json', fileSerializer.serialize(players))
  }

  function handleAddPlayer() {
    const name = search.trim()
    if (!name) return

    try {
      createPlayer(name)
    } catch (error) {
      toast.error(errorMessage(error), { closeButton: true })
      return
    }
    toast.success(`Jogador "${name}" adicionado!`, {
      closeButton: true,
    })
    setSearch('')
  }

  function normalize() {
    if (players.length === 0) return

    const diff = normalizeRatings()
    toast.success(
      `Pontuações normalizadas. Diferença aplicada: ${diff.toFixed(2)}.`,
      {
        closeButton: true,
      }
    )
  }

  function handleClearAll() {
    replacePlayers([])
    setIsClearDialogOpen(false)
    toast.success('Todos os jogadores foram removidos.', { closeButton: true })
  }

  async function copyRanking() {
    const sorted = [...players].sort((a, b) => b.rating.power - a.rating.power)
    const lines = sorted.map(
      (current, index) =>
        `#${index + 1}: ${current.name} - ${Math.round(current.rating.power)}${ratingSystem.isCalibrated(current.rating) ? '' : ' (?)'}`
    )
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
    } catch {
      toast.error('Não foi possível copiar para a área de transferência.', {
        closeButton: true,
      })
      return
    }
    toast.success('Rankings copiados!', { closeButton: true })
  }

  const availablePlayers = useMemo(() => {
    const filtered = players
      .filter((p) => !selectedIds.includes(p.id))
      .sort((a, b) => b.rating.power - a.rating.power)

    if (!search.trim()) return filtered
    const query = search.toLowerCase()
    return filtered.filter((p) => p.name.toLowerCase().includes(query))
  }, [players, selectedIds, search])

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setIsDragOver(false)

    // Soltar um jogador de um slot na lista lateral o tira do time
    const payload = getDragPayload(e)
    if (payload?.origin.kind === 'slot') {
      setSlot(payload.origin, null)
    }
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    if (!isPlayerDrag(e)) return
    e.preventDefault()
    setIsDragOver(true)
  }

  function handleDragLeave() {
    setIsDragOver(false)
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      data-dragover={isDragOver}
      className="flex flex-col h-full gap-2 p-4 rounded-xl border border-border bg-card shadow-md w-[320px] transition-colors data-[dragover=true]:border-primary data-[dragover=true]:bg-primary/5"
    >
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
          Jogadores
        </h3>
        <div className="flex gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                disabled={players.length === 0}
                onClick={normalize}
              >
                <Scale size={14} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              Normalizar as pontuações para manter a média em 1500
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={importPlayers}
              >
                <Download size={14} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Importar jogadores</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={exportPlayers}
              >
                <Upload size={14} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Exportar jogadores</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={copyRanking}
              >
                <Copy size={14} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Copiar rankings</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 text-destructive hover:text-destructive"
                disabled={players.length === 0}
                onClick={() => setIsClearDialogOpen(true)}
              >
                <Trash2 size={14} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Limpar jogadores</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <Dialog open={isClearDialogOpen} onOpenChange={setIsClearDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Limpar todos os jogadores?</DialogTitle>
            <DialogDescription>
              Esta ação removerá permanentemente todos os{' '}
              {players.length} jogadores cadastrados. Não é
              possível desfazer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsClearDialogOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleClearAll}
            >
              Limpar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="flex gap-1">
        <div className="relative flex-1">
          <Search
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddPlayer()}
            className="pl-8 h-8 text-sm"
          />
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              disabled={!search.trim()}
              onClick={handleAddPlayer}
            >
              <UserPlus size={14} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Adicionar jogador</TooltipContent>
        </Tooltip>
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col gap-2 min-h-0">
        {availablePlayers.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">
            {players.length === 0
              ? 'No players created yet'
              : search.trim()
                ? 'No players match your search'
                : 'All players are in the match'}
          </p>
        ) : (
          availablePlayers.map((player) => (
            <PlayerCard
              key={player.id}
              player={player}
              onClick={() => selectPlayer(player.id)}
            />
          ))
        )}
      </div>
    </div>
  )
}
