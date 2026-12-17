import { createStore, type StoreApi } from 'zustand/vanilla'
import { persist, type PersistStorage } from 'zustand/middleware'
import {
  emptyTeams,
  hardBalance,
  isFull,
  pruneTeams,
  type RandomFn,
  type Side,
  type Slot,
  type SlotRef,
  setSlot,
  shuffleTeams,
  softBalance,
  swapSlots,
  type Teams,
} from '@/match/balancing'
import {
  applyMatchResult,
  normalizeRatings,
  type Rating,
  type RatingSystem,
} from '@/rating'
import type { ISerializer } from '@/players/serialization'
import {
  findPlayerByName,
  type Player,
  type PlayerId,
  type PlayersMap,
} from '@/players/player'
import { randomPlayerId, uniquePlayerId } from '@/players/player-id'

export type AppState = {
  players: PlayersMap
  teams: Teams
  /** Jogador aberto no inspetor. */
  selectedPlayerId: PlayerId | null
}

export type PlayerChanges = Partial<
  Pick<Player, 'name' | 'rating' | 'date' | 'createdAt'>
>

export type AppActions = {
  /** Cria um jogador com o rating inicial. Lança erro se o nome já existir. */
  createPlayer(name: string): Player
  /** Lança erro se o novo nome pertencer a outro jogador. */
  updatePlayer(id: PlayerId, changes: PlayerChanges): void
  deletePlayers(ids: PlayerId[]): void
  /** Substitui todos os jogadores (importar, limpar). */
  replacePlayers(players: Player[]): void
  /** Desloca as pontuações para a média voltar ao valor inicial. Devolve a diferença aplicada. */
  normalizeRatings(): number
  /** Atualiza os ratings com o resultado da partida. Exige os 10 jogadores. */
  recordResult(winner: Side): void

  setSlot(slot: SlotRef, id: Slot): void
  swapSlots(a: SlotRef, b: SlotRef): void
  clearTeams(): void
  balance(mode: 'soft' | 'hard'): void
  shuffle(): void

  selectPlayer(id: PlayerId | null): void
}

export type AppStore = AppState & AppActions

/** Onde e como os jogadores são persistidos. */
export type PersistenceOptions = {
  key: string
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  serializer: ISerializer<Player[]>
  /**
   * Chamado quando os dados salvos estão ilegíveis. Eles foram movidos para
   * `backupKey`; se ela for `null`, a cópia falhou, os dados ficaram onde
   * estavam e nada será gravado nesta sessão.
   */
  onCorruptData?: (backupKey: string | null, error: unknown) => void
}

export type AppStoreDeps = {
  ratingSystem: RatingSystem
  generateId?: () => string
  random?: RandomFn
  now?: () => Date
  persistence?: PersistenceOptions
}

export class PlayerNameConflictError extends Error {
  readonly existing: Player

  constructor(existing: Player) {
    super(`O jogador "${existing.name}" já existe.`)
    this.name = 'PlayerNameConflictError'
    this.existing = existing
  }
}

function toMap(players: Player[]): PlayersMap {
  return Object.fromEntries(players.map((p) => [p.id, p]))
}

type PersistedState = Pick<AppState, 'players'>

function createPlayersStorage({
  storage,
  serializer,
  onCorruptData,
}: PersistenceOptions): PersistStorage<PersistedState> {
  // Ligado quando os dados ilegíveis não puderam ser copiados: nada é gravado
  // nesta sessão, para não sobrescrever a única cópia que existe.
  let readOnly = false

  return {
    getItem(name) {
      const raw = storage.getItem(name)
      if (!raw) return null
      try {
        return { state: { players: toMap(serializer.deserialize(raw)) } }
      } catch (error) {
        // Preserva os dados ilegíveis antes de recomeçar, para não perdê-los
        const backupKey = `${name}-backup-${Date.now()}`
        try {
          storage.setItem(backupKey, raw)
        } catch {
          readOnly = true
          onCorruptData?.(null, error)
          return null
        }
        storage.removeItem(name)
        onCorruptData?.(backupKey, error)
        return null
      }
    },
    setItem(name, value) {
      if (readOnly) return
      storage.setItem(
        name,
        serializer.serialize(Object.values(value.state.players))
      )
    },
    removeItem(name) {
      storage.removeItem(name)
    },
  }
}

export function createAppStore({
  ratingSystem,
  generateId = randomPlayerId,
  random = Math.random,
  now = () => new Date(),
  persistence,
}: AppStoreDeps): StoreApi<AppStore> {
  const initializer = (
    set: StoreApi<AppStore>['setState'],
    get: StoreApi<AppStore>['getState']
  ): AppStore => {
    const scoreOf = (id: PlayerId) => get().players[id]?.rating.power ?? 0

    /** Troca o conjunto de jogadores e limpa o que apontava para quem saiu. */
    const setPlayers = (players: PlayersMap) =>
      set((state) => ({
        players,
        teams: pruneTeams(state.teams, (id) => id in players),
        selectedPlayerId:
          state.selectedPlayerId !== null && state.selectedPlayerId in players
            ? state.selectedPlayerId
            : null,
      }))

    const assertNameAvailable = (name: string, exceptId?: PlayerId) => {
      const existing = findPlayerByName(Object.values(get().players), name)
      if (existing && existing.id !== exceptId) {
        throw new PlayerNameConflictError(existing)
      }
    }

    return {
      players: {},
      teams: emptyTeams(),
      selectedPlayerId: null,

      createPlayer(name) {
        const trimmed = name.trim()
        if (!trimmed) throw new Error('O nome é obrigatório.')
        assertNameAvailable(trimmed)

        const createdAt = now()
        const player: Player = {
          id: uniquePlayerId((id) => id in get().players, generateId),
          name: trimmed,
          rating: ratingSystem.getInitialRating() as Rating,
          date: createdAt,
          createdAt,
        }
        set((state) => ({
          players: { ...state.players, [player.id]: player },
        }))
        return player
      },

      updatePlayer(id, changes) {
        const current = get().players[id]
        if (!current) throw new Error('Jogador não encontrado.')

        const name = changes.name?.trim() ?? current.name
        if (!name) throw new Error('O nome é obrigatório.')
        if (name !== current.name) assertNameAvailable(name, id)

        set((state) => ({
          players: { ...state.players, [id]: { ...current, ...changes, name } },
        }))
      },

      deletePlayers(ids) {
        const removed = new Set(ids)
        setPlayers(
          toMap(Object.values(get().players).filter((p) => !removed.has(p.id)))
        )
      },

      replacePlayers(players) {
        setPlayers(toMap(players))
      },

      normalizeRatings() {
        const result = normalizeRatings(
          Object.values(get().players),
          ratingSystem.getInitialRating().power
        )
        set({ players: toMap(result.players) })
        return result.diff
      },

      recordResult(winner) {
        const { teams, players } = get()
        if (!isFull(teams)) {
          throw new Error('Os dois times precisam ter 5 jogadores.')
        }
        const resolve = (side: Side) =>
          teams[side].map((id) => {
            const player = id === null ? undefined : players[id]
            if (!player) throw new Error(`Jogador "${id}" não encontrado.`)
            return player
          })
        const loser: Side = winner === 'blue' ? 'red' : 'blue'
        const updated = applyMatchResult(
          ratingSystem,
          resolve(winner),
          resolve(loser),
          now()
        )
        set({ players: { ...players, ...toMap(updated) } })
      },

      setSlot(slot, id) {
        set((state) => ({ teams: setSlot(state.teams, slot, id) }))
      },

      swapSlots(a, b) {
        set((state) => ({ teams: swapSlots(state.teams, a, b) }))
      },

      clearTeams() {
        set({ teams: emptyTeams() })
      },

      balance(mode) {
        const fn = mode === 'soft' ? softBalance : hardBalance
        set((state) => ({ teams: fn(state.teams, scoreOf, random) }))
      },

      shuffle() {
        set((state) => ({ teams: shuffleTeams(state.teams, random) }))
      },

      selectPlayer(id) {
        set({ selectedPlayerId: id })
      },
    }
  }

  if (!persistence) return createStore<AppStore>()(initializer)

  return createStore<AppStore>()(
    persist(initializer, {
      name: persistence.key,
      storage: createPlayersStorage(persistence),
      // Só os jogadores são salvos; times e seleção valem para a sessão
      partialize: (state): PersistedState => ({ players: state.players }),
    })
  )
}
