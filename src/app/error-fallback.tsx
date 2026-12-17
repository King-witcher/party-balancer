import type { ErrorComponentProps } from '@tanstack/react-router'
import { Button } from '@/shared/ui/button'
import { Panel } from '@/shared/ui/panel'

export function ErrorFallback({ error, reset }: ErrorComponentProps) {
  return (
    <div className="w-full h-dvh p-4 flex items-center justify-center bg-background text-foreground">
      <Panel className="max-w-md flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Algo deu errado</h2>
        <p className="text-sm text-muted-foreground">
          Ocorreu um erro inesperado. Os jogadores salvos não foram afetados.
        </p>
        <pre className="text-xs text-muted-foreground whitespace-pre-wrap break-words">
          {error instanceof Error ? error.message : String(error)}
        </pre>
        <div className="flex gap-2 justify-end">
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
