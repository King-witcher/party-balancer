import { Shuffle } from 'lucide-react'
import { useAppActions, useIsFull } from '@/app/store'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { useLocalStorage } from '@/shared/use-local-storage'
import { cn } from '@/shared/utils'
import { ResultDialog } from './result-dialog'

export function MatchActions({ className }: { className?: string }) {
  const isFull = useIsFull()
  const { balance, shuffle } = useAppActions()
  const [keepLanes, setKeepLanes] = useLocalStorage('balance-keep-lanes', true)

  return (
    <div
      className={cn(
        'grid grid-cols-2 items-center gap-3 sm:grid-cols-[1fr_auto_1fr]',
        className
      )}
    >
      <div className="col-span-2 flex flex-col items-center gap-2 sm:order-2 sm:col-span-1">
        <Button
          variant="primary"
          size="lg"
          disabled={!isFull}
          onClick={() => balance(keepLanes ? 'soft' : 'hard')}
          className="btn-lock h-14 w-full px-12 text-lg sm:w-auto"
        >
          Balancear
        </Button>
        <label
          htmlFor="keep-lanes"
          title="Ligado: só troca de lado jogadores da mesma lane. Desligado: procura a divisão mais justa e redistribui as lanes."
          className="flex select-none items-center gap-2 text-gold-2 text-sm hover:text-gold-1"
        >
          <Checkbox
            id="keep-lanes"
            checked={keepLanes}
            onChange={(e) => setKeepLanes(e.target.checked)}
          />
          Manter as lanes
        </label>
      </div>
      <Button
        disabled={!isFull}
        onClick={shuffle}
        className="sm:order-1 sm:mb-7 sm:justify-self-end"
      >
        <Shuffle />
        Sortear
      </Button>
      <ResultDialog
        disabled={!isFull}
        className="sm:order-3 sm:mb-7 sm:justify-self-start"
      />
    </div>
  )
}
