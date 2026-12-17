import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale/pt-BR'
import { CalendarIcon, Info } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAppActions, useAppStore, usePlayer } from '@/app/store'
import { ratingSystem } from '@/rating'
import { Button } from '@/shared/ui/button'
import { Calendar } from '@/shared/ui/calendar'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'
import { cn, errorMessage } from '@/shared/utils'
import { daysSince, formatDuration, formatElapsed } from './activity'
import { EloGem } from './elo'
import { type Player, playerSchema } from './player'

const formSchema = z.object({
  name: playerSchema.shape.name,
  score: z.coerce.number('Informe um número.').min(0, 'Não pode ser negativo.'),
  k: z.coerce.number('Informe um número.').min(1, 'O mínimo é 1.'),
  date: playerSchema.shape.date,
  createdAt: playerSchema.shape.createdAt,
})

type PlayerFormData = z.output<typeof formSchema>

/** Edição de um jogador. Abre sozinho quando há um jogador selecionado. */
export function InspectorDialog() {
  const player = usePlayer(useAppStore((s) => s.selectedPlayerId))
  const { selectPlayer } = useAppActions()

  return (
    <Dialog
      open={player !== null}
      onOpenChange={(open) => !open && selectPlayer(null)}
    >
      {player && (
        <DialogContent className="sm:max-w-md">
          <InspectorForm key={player.id} player={player} />
        </DialogContent>
      )}
    </Dialog>
  )
}

function InspectorForm({ player }: { player: Player }) {
  const { updatePlayer, deletePlayers, selectPlayer } = useAppActions()
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const {
    register,
    handleSubmit,
    control,
    formState: { isDirty, errors },
  } = useForm<PlayerFormData>({
    resolver: zodResolver(formSchema) as never,
    defaultValues: {
      name: player.name,
      score: player.rating.power,
      k: player.rating.kFactor,
      date: player.date,
      createdAt: player.createdAt,
    },
  })

  function onSubmit(data: PlayerFormData) {
    try {
      updatePlayer(player.id, {
        name: data.name,
        rating: { power: data.score, kFactor: data.k },
        date: data.date,
        createdAt: data.createdAt,
      })
    } catch (error) {
      toast.error(errorMessage(error))
      return
    }
    toast.success(`${data.name} foi atualizado.`)
    selectPlayer(null)
  }

  function handleDelete() {
    deletePlayers([player.id])
    toast.success(`${player.name} foi excluído.`)
  }

  const calibrated = ratingSystem.isCalibrated(player.rating)

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-3 normal-case">
          <EloGem player={player} className="size-3" />
          <span className="min-w-0 truncate">{player.name}</span>
        </DialogTitle>
        <DialogDescription>
          {calibrated
            ? 'Ranking calibrado.'
            : 'Em calibração: o Elo ainda muda bastante a cada partida.'}
        </DialogDescription>
      </DialogHeader>

      <dl className="grid grid-cols-2 border border-gold-6 bg-black/40">
        <Stat label="Última atividade">
          {formatElapsed(daysSince(player.date))}
        </Stat>
        <Stat label="Idade do cadastro" className="border-gold-6 border-l">
          {player.createdAt
            ? formatDuration(daysSince(player.createdAt))
            : 'Desconhecida'}
        </Stat>
      </dl>

      <Field label="Nome" htmlFor="player-name" error={errors.name?.message}>
        <Input
          id="player-name"
          autoComplete="off"
          aria-invalid={!!errors.name}
          {...register('name')}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field
          label="Elo"
          htmlFor="player-score"
          error={errors.score?.message}
          help="Pontuação que representa o nível do jogador. Quem é novo começa com 1500."
        >
          <Input
            id="player-score"
            type="number"
            step="any"
            aria-invalid={!!errors.score}
            {...register('score')}
          />
        </Field>
        <Field
          label="Fator K"
          htmlFor="player-k"
          error={errors.k?.message}
          help="O quanto o Elo muda a cada partida. Começa alto, para calibrar rápido quem é novo, e cai conforme o jogador joga."
        >
          <Input
            id="player-k"
            type="number"
            step="any"
            aria-invalid={!!errors.k}
            {...register('k')}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field
          label="Última atividade"
          htmlFor="player-date"
          help="Dia do cadastro ou da última partida registrada."
        >
          <Controller
            name="date"
            control={control}
            render={({ field }) => (
              <DateField
                id="player-date"
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </Field>
        <Field
          label="Cadastrado em"
          htmlFor="player-created"
          help="Jogadores cadastrados antes de o app gravar essa data aparecem sem ela. Você pode preencher à mão."
        >
          <Controller
            name="createdAt"
            control={control}
            render={({ field }) => (
              <DateField
                id="player-created"
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-gold-6 border-t pt-5">
        {confirmingDelete ? (
          <div className="flex items-center gap-2">
            <Button type="button" variant="destructive" onClick={handleDelete}>
              Excluir de vez
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setConfirmingDelete(false)}
            >
              Manter
            </Button>
          </div>
        ) : (
          <>
            <Button
              type="button"
              variant="ghost"
              className="px-3 text-side-red hover:text-side-red"
              onClick={() => setConfirmingDelete(true)}
            >
              Excluir jogador
            </Button>
            <Button type="submit" variant="primary" disabled={!isDirty}>
              Salvar
            </Button>
          </>
        )}
      </div>
    </form>
  )
}

function Stat({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-0.5 px-4 py-3', className)}>
      <dt className="text-mist text-sm">{label}</dt>
      <dd className="font-semibold text-gold-1 text-lg first-letter:uppercase">
        {children}
      </dd>
    </div>
  )
}

function Field({
  label,
  htmlFor,
  help,
  error,
  children,
}: {
  label: string
  htmlFor: string
  help?: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <Label htmlFor={htmlFor}>{label}</Label>
        {help && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`Sobre: ${label}`}
                className="text-mist hover:text-gold-1"
              >
                <Info className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{help}</TooltipContent>
          </Tooltip>
        )}
      </div>
      {children}
      {error && <span className="text-side-red text-sm">{error}</span>}
    </div>
  )
}

function DateField({
  id,
  value,
  onChange,
}: {
  id: string
  value: Date | null
  onChange: (date: Date) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="field"
          className={cn('justify-start px-3', !value && 'text-mist')}
        >
          <CalendarIcon className="text-gold-3" />
          {value ? format(value, 'dd/MM/yyyy') : 'Desconhecida'}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-1">
        <Calendar
          mode="single"
          locale={ptBR}
          // sem required, clicar no dia selecionado o desmarca
          required
          selected={value ?? undefined}
          defaultMonth={value ?? undefined}
          disabled={{ after: new Date() }}
          onSelect={(date) => {
            onChange(date)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
