import { useState } from 'react'
import { Info, Loader2, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useAppActions, usePlayersList } from '@/app/store'
import { findPlayerByName, type PlayerId } from '@/players/player'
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
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'
import { useLocalStorage } from '@/shared/use-local-storage'
import { errorMessage } from '@/shared/utils'
import { SIDES, type Side } from './balancing'
import { SIDE_LABEL } from './sides'

const OPENAI_KEY_STORAGE = 'openai-api-key'

type ResolvedPlayer = {
  rawName: string
  resolvedName: string
  isNew: boolean
}

type ResolvedResult = Record<Side, ResolvedPlayer[]>

export function AiTeamBuilder() {
  const players = usePlayersList()
  const { createPlayer, setSlot } = useAppActions()
  const [open, setOpen] = useState(false)
  const [apiKey, setApiKey] = useLocalStorage<string>(OPENAI_KEY_STORAGE, '')
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState<ResolvedResult | null>(null)
  const [editingKey, setEditingKey] = useState(false)

  function reset() {
    setText('')
    setPreview(null)
    setEditingKey(false)
  }

  function handleOpenChange(isOpen: boolean) {
    setOpen(isOpen)
    if (!isOpen) reset()
  }

  function resolvePlayer(rawName: string): ResolvedPlayer {
    const trimmed = rawName.trim()
    const existing = findPlayerByName(players, trimmed)
    if (existing) {
      return { rawName: trimmed, resolvedName: existing.name, isNew: false }
    }
    return { rawName: trimmed, resolvedName: trimmed, isNew: true }
  }

  async function handleStructure() {
    if (!apiKey.trim() || !text.trim()) return
    setLoading(true)
    try {
      // Carregado sob demanda: o SDK da OpenAI fica fora do bundle principal
      const { extractTeams } = await import('./extract-teams')
      const result = await extractTeams(apiKey, text)

      if ('error' in result) {
        toast.error(result.error)
        return
      }

      setPreview({
        blue: result.blue.map(resolvePlayer),
        red: result.red.map(resolvePlayer),
      })
    } catch (error) {
      console.error(error)
      toast.error(`Falha ao extrair os times: ${errorMessage(error)}`)
    } finally {
      setLoading(false)
    }
  }

  function handleConfirm() {
    if (!preview) return

    // Resolve de novo pelo nome: a base pode ter mudado desde a prévia
    let newCount = 0
    const toId = (player: ResolvedPlayer): PlayerId => {
      const existing = findPlayerByName(players, player.resolvedName)
      if (existing) return existing.id
      newCount++
      return createPlayer(player.resolvedName).id
    }

    let ids: Record<Side, PlayerId[]>
    try {
      ids = { blue: preview.blue.map(toId), red: preview.red.map(toId) }
    } catch (error) {
      toast.error(errorMessage(error))
      return
    }

    for (const side of SIDES) {
      ids[side].forEach((id, index) => setSlot({ side, index }, id))
    }

    toast.success(
      newCount > 0
        ? `Times montados! ${newCount} novo(s) jogador(es) criado(s).`
        : 'Times montados com IA!'
    )
    handleOpenChange(false)
  }

  const showApiKeyInput = !apiKey.trim() || editingKey

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="px-3">
          <Sparkles />
          Extrair com IA
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Extrair times com IA</DialogTitle>
          <DialogDescription>
            Cole um texto com os dois times de 5 e a IA monta a escalação.
          </DialogDescription>
        </DialogHeader>

        {!preview && (
          <div className="flex flex-col gap-4">
            {showApiKeyInput ? (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Label htmlFor="openai-key">Chave da API OpenAI</Label>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label="Mais informações sobre a chave da API"
                        className="text-mist hover:text-gold-1"
                      >
                        <Info size={14} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="break-words">
                      <p className="leading-relaxed">
                        Gere suas chaves em{' '}
                        <a
                          href="https://platform.openai.com/api-keys"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          platform.openai.com/api-keys
                        </a>
                        . Caso os US$5 iniciais acabem, é possível comprar
                        créditos a partir de US$5 em{' '}
                        <a
                          href="https://platform.openai.com/settings/organization/billing/overview"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          platform.openai.com/settings/organization/billing/overview
                        </a>
                        .
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <Input
                  id="openai-key"
                  type="password"
                  placeholder="sk-..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  autoComplete="off"
                />
                <p className="text-mist text-sm">
                  A chave fica salva apenas no seu navegador (localStorage).
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 text-mist text-sm">
                <span>Chave da API OpenAI configurada.</span>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0"
                  onClick={() => setEditingKey(true)}
                >
                  Alterar chave
                </Button>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="ai-text">Texto dos times</Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Mais informações sobre o texto"
                      className="text-mist hover:text-gold-1"
                    >
                      <Info size={14} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="leading-relaxed">
                      Qualquer texto que expresse a formação dos dois times —
                      desde que contenha os nicknames exatos dos jogadores e não
                      seja excessivamente complexo.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <textarea
                id="ai-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  'Ex.:\nTime 1: Fulano, Ciclano, Beltrano, Sicrano, Joãozinho\nTime 2: Maria, Ana, Luiza, Carla, Fernanda'
                }
                rows={8}
                className="hex-field resize-y px-3 py-2 text-[15px]"
              />
            </div>
          </div>
        )}

        {preview && (
          <div className="flex flex-col gap-4">
            <p className="text-mist">Revise os jogadores antes de aplicar:</p>
            <div className="grid grid-cols-2 gap-4">
              {SIDES.map((side) => (
                <PreviewColumn key={side} side={side} players={preview[side]} />
              ))}
            </div>
            <p className="text-mist text-sm">
              Quem está marcado como{' '}
              <span className="font-semibold text-hex-2">Novo</span> será
              cadastrado com o Elo inicial. Os outros já estão na base.
            </p>
          </div>
        )}

        <DialogFooter>
          {!preview ? (
            <Button
              variant="primary"
              onClick={handleStructure}
              disabled={loading || !apiKey.trim() || !text.trim()}
            >
              {loading && <Loader2 className="animate-spin" />}
              Extrair
            </Button>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setPreview(null)}>
                Voltar
              </Button>
              <Button variant="primary" onClick={handleConfirm}>
                Montar times
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PreviewColumn({
  side,
  players,
}: {
  side: Side
  players: ResolvedPlayer[]
}) {
  return (
    <div
      data-side={side}
      className="flex min-w-0 flex-col gap-2 border border-gold-6 bg-linear-to-b from-side/15 to-70% to-transparent p-3"
    >
      <h3 className="font-bold font-display text-side uppercase tracking-wide">
        {SIDE_LABEL[side]}
      </h3>
      <ul className="flex flex-col gap-1.5">
        {players.map((p, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: stable order from preview
            key={i}
            className="flex items-baseline justify-between gap-2"
          >
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-gold-1">{p.resolvedName}</span>
              {p.rawName !== p.resolvedName && (
                <span className="truncate text-mist text-xs">
                  no texto: {p.rawName}
                </span>
              )}
            </span>
            {p.isNew && (
              <span className="shrink-0 font-semibold text-hex-2 text-sm">
                Novo
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
