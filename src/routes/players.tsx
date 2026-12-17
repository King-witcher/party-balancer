import { createFileRoute } from '@tanstack/react-router'
import { PlayersPage } from '@/players/players-page'

export const Route = createFileRoute('/players')({
  component: PlayersPage,
})
