import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import {
  createHashHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import './main.css'

// Import the generated route tree
import { routeTree } from './route-tree.gen'

// Rotas no hash (#/players): recarregar a página funciona em qualquer
// hospedagem estática, sem regra de redirecionamento
const router = createRouter({ routeTree, history: createHashHistory() })

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// Render the app
const rootElement = document.getElementById('root')!
if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  root.render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>
  )
}
