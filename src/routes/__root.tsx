import { createRootRoute, Outlet } from '@tanstack/react-router'
import { ErrorFallback } from '@/app/error-fallback'
import { Toaster } from '@/shared/ui/sonner'

export const Route = createRootRoute({
  component: () => (
    <>
      <Outlet />
      <Toaster position="bottom-center" />
    </>
  ),
  // Um erro de renderização mostra esta tela em vez de uma página em branco
  errorComponent: ErrorFallback,
})
