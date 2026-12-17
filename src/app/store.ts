import { useMemo } from 'react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import { isFull, playersInTeams, type Side } from '@/match/balancing'
import type { Player, PlayerId } from '@/players/player'
import { storageSerializer } from '@/players/serialization'
import { ratingSystem } from '@/rating'
import { type AppStore, createAppStore } from './app-store'

export const appStore = createAppStore({
  ratingSystem,
  persistence: {
    // Mesma chave de sempre: os dados já salvos continuam sendo lidos
    key: 'players',
    storage: localStorage,
    serializer: storageSerializer,
    onCorruptData(backupKey) {
      alert(
        backupKey
          ? `Falha ao carregar os jogadores salvos. Começando com uma lista vazia. Os dados antigos foram preservados no localStorage, na chave "${backupKey}".`
          : 'Falha ao carregar os jogadores salvos, e não foi possível fazer uma cópia deles. Para não perdê-los, as alterações desta sessão não serão salvas.'
      )
    },
  },
})

export function useAppStore<T>(selector: (state: AppStore) => T): T {
  return useStore(appStore, selector)
}

/** Ações do store (referências estáveis, não causam re-render). */
export function useAppActions() {
  return useAppStore(
    useShallow((s) => ({
      createPlayer: s.createPlayer,
      updatePlayer: s.updatePlayer,
      deletePlayers: s.deletePlayers,
      replacePlayers: s.replacePlayers,
      normalizeRatings: s.normalizeRatings,
      recordResult: s.recordResult,
      setSlot: s.setSlot,
      swapSlots: s.swapSlots,
      clearTeams: s.clearTeams,
      balance: s.balance,
      shuffle: s.shuffle,
      selectPlayer: s.selectPlayer,
    }))
  )
}

export function usePlayersList(): Player[] {
  const players = useAppStore((s) => s.players)
  return useMemo(() => Object.values(players), [players])
}

export function usePlayer(id: PlayerId | null): Player | null {
  return useAppStore((s) => (id === null ? null : (s.players[id] ?? null)))
}

export function useTeams() {
  return useAppStore((s) => s.teams)
}

/** Ids escalados nos dois times. */
export function useSelectedPlayerIds(): PlayerId[] {
  const teams = useTeams()
  return useMemo(() => playersInTeams(teams), [teams])
}

export function useIsFull(): boolean {
  return useAppStore((s) => isFull(s.teams))
}

/** Jogadores de um time, na ordem das lanes; `null` nos slots vagos. */
export function useTeamPlayers(side: Side): (Player | null)[] {
  const team = useAppStore((s) => s.teams[side])
  const players = useAppStore((s) => s.players)
  return useMemo(
    () => team.map((id) => (id === null ? null : (players[id] ?? null))),
    [team, players]
  )
}
