import { createRootRoute, Outlet } from '@tanstack/react-router'
import { AppShell } from '@/app/app-shell'
import { ErrorFallback } from '@/app/error-fallback'
import { InspectorDialog } from '@/players/inspector-dialog'
import { Toaster } from '@/shared/ui/sonner'

export const Route = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
      <InspectorDialog />
      <Toaster position="bottom-center" closeButton />
    </AppShell>
  ),
  // Um erro de renderização mostra esta tela em vez de uma página em branco
  errorComponent: ErrorFallback,
})
