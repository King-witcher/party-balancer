import { PlayerRow } from '@/types/player'
import { createContext, use } from 'react'

export type PlayersMap = Record<string, PlayerRow>

export type PlayerRepositoryData = {
  playersMap: PlayersMap
  playersList: PlayerRow[]
  /** Rejeita se já existir um jogador com o mesmo nome (sem diferenciar maiúsculas). */
  create: (player: PlayerRow) => Promise<void>
  delete: (name: string) => Promise<void>
  /** Rejeita se o novo nome pertencer a outro jogador (sem diferenciar maiúsculas). */
  update: (name: string, newData: PlayerRow) => Promise<void>
  import: (players: PlayerRow[]) => Promise<void>
}

export const PlayerStoreContext = createContext<PlayerRepositoryData | null>(
  null
)

export function usePlayerStore() {
  const context = use(PlayerStoreContext)
  if (!context) {
    throw new Error('usePlayerStore must be used within a PlayerStoreProvider')
  }
  return context
}

/** Busca um jogador pelo nome sem diferenciar maiúsculas/minúsculas. */
export function findPlayerByName(
  players: PlayerRow[],
  name: string
): PlayerRow | undefined {
  const normalized = name.trim().toLowerCase()
  return players.find((p) => p.name.toLowerCase() === normalized)
}
