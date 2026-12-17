import type { ComponentProps } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Trash2, Save, Info, CalendarIcon } from 'lucide-react'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { useAppActions, useAppStore, usePlayer } from '@/app/store'
import { cn } from '@/shared/utils'
import { Panel } from '@/shared/ui/panel'
import { Label } from '@/shared/ui/label'
import { Input } from '@/shared/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'
import { Button } from '@/shared/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import { Calendar } from '@/shared/ui/calendar'
import { type Player, playerSchema } from './player'

const formSchema = z.object({
  name: playerSchema.shape.name,
  score: z.coerce.number().min(0, 'Must be positive'),
  k: z.coerce.number().min(1, 'Must be at least 1'),
  date: playerSchema.shape.date,
})

type PlayerFormData = z.output<typeof formSchema>

type Props = Omit<ComponentProps<'div'>, 'children'>

export function InspectorPanel({ className, ...rest }: Props) {
  const selectedPlayerId = useAppStore((s) => s.selectedPlayerId)
  const selectedPlayer = usePlayer(selectedPlayerId)
  const { updatePlayer, deletePlayer } = useAppActions()

  function handleUpdate(data: PlayerFormData) {
    if (!selectedPlayer) return

    try {
      updatePlayer(selectedPlayer.id, {
        name: data.name,
        rating: { power: data.score, kFactor: data.k },
        date: data.date,
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
      return
    }
    toast.success('Player updated successfully')
  }

  function handleDelete() {
    if (!selectedPlayer) return

    deletePlayer(selectedPlayer.id)
    toast.success(`Player "${selectedPlayer.name}" deleted successfully`)
  }

  return (
    <Panel {...rest} className={cn('w-80 flex flex-col h-full', className)}>
      {selectedPlayer ? (
        <InspectorPanelInner
          // Remonta o formulário ao trocar de jogador ou quando os dados dele
          // mudam por fora (ex.: resultado de partida)
          key={formKey(selectedPlayer)}
          selectedPlayer={selectedPlayer}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
        />
      ) : (
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-2">
          <p className="text-sm">Selecione um jogador para inspecionar</p>
        </div>
      )}
    </Panel>
  )
}

type InnerProps = {
  selectedPlayer: Player
  onUpdate: (data: PlayerFormData) => void
  onDelete: () => void
}

function InspectorPanelInner({
  selectedPlayer,
  onUpdate,
  onDelete,
}: InnerProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { isDirty, errors },
  } = useForm<PlayerFormData>({
    resolver: zodResolver(formSchema) as never,
    defaultValues: {
      name: selectedPlayer.name,
      score: selectedPlayer.rating.power,
      k: selectedPlayer.rating.kFactor,
      date: selectedPlayer.date,
    },
  })

  const onSubmit = onUpdate

  function handleDelete() {
    onDelete()
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-4 h-full"
    >
      <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
        Inspecionar
      </h2>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="player-name">Nome</Label>
        <Input id="player-name" {...register('name')} />
        {errors.name && (
          <span className="text-xs text-red-500">{errors.name.message}</span>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="player-score">Elo</Label>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info size={14} className="text-muted-foreground cursor-help" />
            </TooltipTrigger>
            <TooltipContent side="right" className="max-w-[220px]">
              Pontuação que representa o nível de habilidade do jogador.
              Jogadores novos começam com 1500.
            </TooltipContent>
          </Tooltip>
        </div>
        <Input
          id="player-score"
          type="number"
          step="1"
          {...register('score')}
        />
        {errors.score && (
          <span className="text-xs text-red-500">{errors.score.message}</span>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="player-k">Fator K</Label>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info size={14} className="text-muted-foreground cursor-help" />
            </TooltipTrigger>
            <TooltipContent side="right" className="max-w-[220px]">
              Controla o quanto o Elo muda a cada partida. Valores altos
              significam ajustes maiores — ideal para jogadores novos que ainda
              estão sendo calibrados.
            </TooltipContent>
          </Tooltip>
        </div>
        <Input id="player-k" type="number" step="1" {...register('k')} />
        {errors.k && (
          <span className="text-xs text-red-500">{errors.k.message}</span>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="player-date">Data</Label>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info size={14} className="text-muted-foreground cursor-help" />
            </TooltipTrigger>

            <TooltipContent side="right" className="max-w-[220px]">
              Data da última atualização do rating do jogador.
            </TooltipContent>
          </Tooltip>
        </div>
        <Controller
          name="date"
          control={control}
          render={({ field }) => (
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  // data-empty={!field.value}
                  className="w-[280px] justify-start text-left font-normal data-[empty=true]:text-muted-foreground"
                >
                  <CalendarIcon />
                  {format(field.value, 'PPP')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  // sem required, clicar no dia selecionado o desmarca e
                  // format(undefined) quebra a renderização
                  required
                  selected={field.value}
                  onSelect={field.onChange}
                />
              </PopoverContent>
            </Popover>
          )}
        />
        {errors.date && (
          <span className="text-xs text-red-500">{errors.date.message}</span>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-2">
        <Button
          type="submit"
          disabled={!isDirty}
          className={cn(
            'w-full transition-all',
            isDirty &&
              'ring-2 ring-primary/50 shadow-[0_0_12px_rgba(var(--primary),0.4)] animate-pulse'
          )}
        >
          <Save size={16} />
          Salvar
        </Button>

        <Button
          type="button"
          variant="destructive"
          className="w-full"
          onClick={handleDelete}
        >
          <Trash2 size={16} />
          Excluir
        </Button>
      </div>
    </form>
  )
}

/** Muda sempre que o jogador muda, para o formulário não ficar com dados velhos. */
function formKey(player: Player): string {
  const { id, name, rating, date } = player
  return [id, name, rating.power, rating.kFactor, date.getTime()].join('|')
}
