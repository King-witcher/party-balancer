import type { ErrorComponentProps } from '@tanstack/react-router'
import { Button } from '@/shared/ui/button'
import { Panel } from '@/shared/ui/panel'
import { errorMessage } from '@/shared/utils'

export function ErrorFallback({ error, reset }: ErrorComponentProps) {
  return (
    <div className="hex-backdrop flex min-h-dvh items-center justify-center p-4">
      <Panel className="flex max-w-md flex-col gap-4">
        <h1 className="font-bold font-display text-gold-1 text-xl uppercase tracking-wide">
          Algo deu errado
        </h1>
        <p className="text-mist">
          Ocorreu um erro inesperado. Os jogadores salvos não foram afetados.
        </p>
        <pre className="whitespace-pre-wrap break-words border border-gold-6 bg-black/40 p-3 text-mist text-sm">
          {errorMessage(error)}
        </pre>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={reset}>
            Tentar novamente
          </Button>
          <Button onClick={() => window.location.reload()}>
            Recarregar página
          </Button>
        </div>
      </Panel>
    </div>
  )
}
