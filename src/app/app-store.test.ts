import { describe, expect, it, vi } from 'vitest'
import { isFull, playersInTeams, type Side } from '@/match/balancing'
import type { Player } from '@/players/player'
import { JsonSerializer } from '@/players/serialization/json-serializer'
import { VersionedSerializer } from '@/players/serialization/versioned-serializer'
import { DynamicKSystem } from '@/rating/dynamic-k-elo-system'
import {
  type AppStoreDeps,
  createAppStore,
  type PersistenceOptions,
  PlayerNameConflictError,
} from './app-store'

// Mesma configuração usada pela aplicação (src/rating/index.ts)
const ratingSystem = new DynamicKSystem({
  initialK: 100,
  initialPower: 1500,
  kDecayFactor: 0.11,
  leastKValue: 40,
  kThreshold: 90,
})

const NOW = new Date(2026, 5, 15, 20, 0)

function counter(prefix = 'id'): () => string {
  let next = 0
  return () => `${prefix}-${++next}`
}

/** Gerador pseudoaleatório determinístico (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function createStore(deps: Partial<AppStoreDeps> = {}) {
  return createAppStore({
    ratingSystem,
    generateId: counter(),
    random: seeded(1),
    now: () => NOW,
    ...deps,
  })
}

type Store = ReturnType<typeof createStore>

/** Cria 10 jogadores e escala os 5 primeiros no azul e os outros no vermelho. */
function fillTeams(store: Store): Player[] {
  const players = Array.from({ length: 10 }, (_, i) =>
    store.getState().createPlayer(`Jogador ${i}`)
  )
  players.forEach((p, i) => {
    const side: Side = i < 5 ? 'blue' : 'red'
    store.getState().setSlot({ side, index: i % 5 }, p.id)
  })
  return players
}

class MemoryStorage {
  readonly data = new Map<string, string>()

  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value)
  }

  removeItem(key: string): void {
    this.data.delete(key)
  }
}

function persistence(
  storage: PersistenceOptions['storage'],
  onCorruptData?: PersistenceOptions['onCorruptData']
): PersistenceOptions {
  return {
    key: 'players',
    storage,
    serializer: new VersionedSerializer(
      new JsonSerializer(),
      counter('legacy')
    ),
    onCorruptData,
  }
}

describe('createAppStore', () => {
  it('começa vazio', () => {
    const state = createStore().getState()
    expect(state.players).toEqual({})
    expect(playersInTeams(state.teams)).toEqual([])
    expect(state.selectedPlayerId).toBeNull()
  })

  describe('createPlayer', () => {
    it('cria com o nome sem espaços, id gerado, rating inicial e data atual', () => {
      const store = createStore()
      const player = store.getState().createPlayer('  Ana  ')
      expect(player).toEqual({
        id: 'id-1',
        name: 'Ana',
        rating: { power: 1500, kFactor: 100 },
        date: NOW,
        createdAt: NOW,
      })
      expect(store.getState().players).toEqual({ 'id-1': player })
    })

    it('sorteia outro id quando o gerado já pertence a alguém', () => {
      const ids = ['abc123', 'abc123', 'xyz789']
      const store = createStore({ generateId: () => ids.shift() as string })
      expect(store.getState().createPlayer('Ana').id).toBe('abc123')
      expect(store.getState().createPlayer('Bia').id).toBe('xyz789')
    })

    it('rejeita nome repetido sem diferenciar maiúsculas', () => {
      const store = createStore()
      const ana = store.getState().createPlayer('Ana')
      let error: unknown
      try {
        store.getState().createPlayer(' aNA ')
      } catch (e) {
        error = e
      }
      expect(error).toBeInstanceOf(PlayerNameConflictError)
      expect((error as PlayerNameConflictError).existing).toBe(ana)
      expect(Object.keys(store.getState().players)).toEqual(['id-1'])
    })

    it('rejeita nome vazio', () => {
      const store = createStore()
      expect(() => store.getState().createPlayer('')).toThrow()
      expect(() => store.getState().createPlayer('   ')).toThrow()
      expect(store.getState().players).toEqual({})
    })
  })

  describe('updatePlayer', () => {
    it('renomear mantém o jogador no seu slot (os times guardam ids)', () => {
      const store = createStore()
      const ana = store.getState().createPlayer('Ana')
      store.getState().setSlot({ side: 'red', index: 2 }, ana.id)

      store.getState().updatePlayer(ana.id, { name: '  Ana Paula ' })

      const state = store.getState()
      expect(state.players[ana.id].name).toBe('Ana Paula')
      expect(state.teams.red[2]).toBe(ana.id)
    })

    it('rejeita renomear para o nome de outro jogador', () => {
      const store = createStore()
      const ana = store.getState().createPlayer('Ana')
      store.getState().createPlayer('Bia')
      expect(() =>
        store.getState().updatePlayer(ana.id, { name: 'bia' })
      ).toThrow(PlayerNameConflictError)
      expect(store.getState().players[ana.id].name).toBe('Ana')
    })

    it('permite mudar só a caixa do próprio nome', () => {
      const store = createStore()
      const ana = store.getState().createPlayer('ana')
      store.getState().updatePlayer(ana.id, { name: 'ANA' })
      expect(store.getState().players[ana.id].name).toBe('ANA')
    })

    it('rejeita nome vazio e jogador inexistente', () => {
      const store = createStore()
      const ana = store.getState().createPlayer('Ana')
      expect(() =>
        store.getState().updatePlayer(ana.id, { name: '  ' })
      ).toThrow()
      expect(() =>
        store.getState().updatePlayer('nope', { name: 'X' })
      ).toThrow()
    })

    it('atualiza rating e data sem mexer no nome', () => {
      const store = createStore()
      const ana = store.getState().createPlayer('Ana')
      const date = new Date(2026, 3, 1)
      store
        .getState()
        .updatePlayer(ana.id, { rating: { power: 1600, kFactor: 50 }, date })
      expect(store.getState().players[ana.id]).toEqual({
        id: ana.id,
        name: 'Ana',
        rating: { power: 1600, kFactor: 50 },
        date,
        createdAt: NOW,
      })
    })
  })

  describe('deletePlayers', () => {
    it('exclui vários de uma vez e ignora ids desconhecidos', () => {
      const store = createStore()
      const [first, second, ...rest] = fillTeams(store)

      store.getState().deletePlayers([first.id, second.id, 'nope'])

      const state = store.getState()
      expect(Object.keys(state.players)).toEqual(rest.map((p) => p.id))
      expect(playersInTeams(state.teams)).toEqual(rest.map((p) => p.id))
    })

    it('tira o jogador dos times e limpa a seleção', () => {
      const store = createStore()
      const ana = store.getState().createPlayer('Ana')
      const bia = store.getState().createPlayer('Bia')
      store.getState().setSlot({ side: 'blue', index: 0 }, ana.id)
      store.getState().setSlot({ side: 'red', index: 0 }, bia.id)
      store.getState().selectPlayer(ana.id)

      store.getState().deletePlayers([ana.id])

      const state = store.getState()
      expect(Object.keys(state.players)).toEqual([bia.id])
      expect(playersInTeams(state.teams)).toEqual([bia.id])
      expect(state.selectedPlayerId).toBeNull()
    })

    it('mantém a seleção de outro jogador', () => {
      const store = createStore()
      const ana = store.getState().createPlayer('Ana')
      const bia = store.getState().createPlayer('Bia')
      store.getState().selectPlayer(bia.id)
      store.getState().deletePlayers([ana.id])
      expect(store.getState().selectedPlayerId).toBe(bia.id)
    })
  })

  describe('replacePlayers', () => {
    it('remove dos times e da seleção quem não está na nova lista', () => {
      const store = createStore()
      const [first, second] = fillTeams(store)
      store.getState().selectPlayer(first.id)

      const novo: Player = {
        id: 'novo',
        name: 'Novo',
        rating: { power: 1500, kFactor: 100 },
        date: NOW,
        createdAt: NOW,
      }
      store.getState().replacePlayers([second, novo])

      const state = store.getState()
      expect(Object.keys(state.players).sort()).toEqual(
        [second.id, 'novo'].sort()
      )
      expect(playersInTeams(state.teams)).toEqual([second.id])
      expect(state.teams.blue[1]).toBe(second.id)
      expect(state.selectedPlayerId).toBeNull()
    })

    it('lista vazia limpa tudo', () => {
      const store = createStore()
      fillTeams(store)
      store.getState().replacePlayers([])
      expect(store.getState().players).toEqual({})
      expect(playersInTeams(store.getState().teams)).toEqual([])
    })
  })

  describe('recordResult', () => {
    it('lança erro se os times não estão completos', () => {
      const store = createStore()
      const players = fillTeams(store)
      store.getState().setSlot({ side: 'red', index: 4 }, null)
      const before = store.getState().players

      expect(() => store.getState().recordResult('blue')).toThrow()
      expect(store.getState().players).toBe(before)
      expect(players).toHaveLength(10)
    })

    it.each<[Side, Side]>([
      ['blue', 'red'],
      ['red', 'blue'],
    ])('atualiza os 10 ratings (vitória do %s)', (winner, loser) => {
      const store = createStore()
      fillTeams(store)
      store.getState().createPlayer('Reserva')

      store.getState().recordResult(winner)

      const { players, teams } = store.getState()
      for (const id of teams[winner]) {
        expect(players[id!].rating.power).toBeCloseTo(1550)
        expect(players[id!].rating.kFactor).toBeCloseTo(93.4)
        expect(players[id!].date).toBe(NOW)
      }
      for (const id of teams[loser]) {
        expect(players[id!].rating.power).toBeCloseTo(1450)
        expect(players[id!].rating.kFactor).toBeCloseTo(93.4)
      }
      // Quem não jogou não muda
      const reserva = Object.values(players).find((p) => p.name === 'Reserva')
      expect(reserva?.rating).toEqual({ power: 1500, kFactor: 100 })
      expect(Object.keys(players)).toHaveLength(11)
    })
  })

  it('normalizeRatings devolve a média ao rating inicial e retorna a diferença', () => {
    const store = createStore()
    const ana = store.getState().createPlayer('Ana')
    const bia = store.getState().createPlayer('Bia')
    store
      .getState()
      .updatePlayer(ana.id, { rating: { power: 1700, kFactor: 60 } })
    store
      .getState()
      .updatePlayer(bia.id, { rating: { power: 1500, kFactor: 60 } })

    expect(store.getState().normalizeRatings()).toBe(100)

    const { players } = store.getState()
    expect(players[ana.id].rating).toEqual({ power: 1600, kFactor: 60 })
    expect(players[bia.id].rating).toEqual({ power: 1400, kFactor: 60 })
  })

  describe('times', () => {
    it('balance hard monta times completos com os mesmos jogadores', () => {
      const store = createStore()
      const players = fillTeams(store)
      players.forEach((p, i) =>
        store.getState().updatePlayer(p.id, {
          rating: { power: 1300 + i * 50, kFactor: 60 },
        })
      )
      store.getState().balance('hard')
      const { teams } = store.getState()
      expect(isFull(teams)).toBe(true)
      expect(playersInTeams(teams).sort()).toEqual(
        players.map((p) => p.id).sort()
      )
    })

    it('clearTeams esvazia os times sem excluir jogadores', () => {
      const store = createStore()
      fillTeams(store)
      store.getState().clearTeams()
      expect(playersInTeams(store.getState().teams)).toEqual([])
      expect(Object.keys(store.getState().players)).toHaveLength(10)
    })

    it('swapSlots e shuffle mantêm os jogadores escalados', () => {
      const store = createStore()
      const players = fillTeams(store)
      store
        .getState()
        .swapSlots({ side: 'blue', index: 0 }, { side: 'red', index: 0 })
      expect(store.getState().teams.blue[0]).toBe(players[5].id)
      store.getState().shuffle()
      expect(playersInTeams(store.getState().teams).sort()).toEqual(
        players.map((p) => p.id).sort()
      )
    })
  })

  describe('persistência', () => {
    it('grava os jogadores a cada mudança e um novo store os recarrega', () => {
      const storage = new MemoryStorage()
      const store = createStore({ persistence: persistence(storage) })
      const ana = store.getState().createPlayer('Ana')
      expect(storage.getItem('players')).not.toBeNull()

      store.getState().updatePlayer(ana.id, {
        rating: { power: 1523.456, kFactor: 93.4 },
      })
      store.getState().setSlot({ side: 'blue', index: 0 }, ana.id)
      store.getState().selectPlayer(ana.id)

      const reloaded = createStore({
        persistence: persistence(storage),
        generateId: counter('other'),
      })
      const state = reloaded.getState()
      expect(Object.keys(state.players)).toEqual([ana.id])
      const restored = state.players[ana.id]
      expect(restored.name).toBe('Ana')
      expect(restored.rating).toEqual({ power: 1523.46, kFactor: 93.4 })
      expect(restored.date.toDateString()).toBe(NOW.toDateString())
      // Times e seleção valem só para a sessão
      expect(playersInTeams(state.teams)).toEqual([])
      expect(state.selectedPlayerId).toBeNull()
    })

    it('exclusões também são gravadas', () => {
      const storage = new MemoryStorage()
      const store = createStore({ persistence: persistence(storage) })
      const ana = store.getState().createPlayer('Ana')
      store.getState().createPlayer('Bia')
      store.getState().deletePlayers([ana.id])

      const reloaded = createStore({ persistence: persistence(storage) })
      expect(
        Object.values(reloaded.getState().players).map((p) => p.name)
      ).toEqual(['Bia'])
    })

    it('move dados corrompidos para uma chave de backup e avisa', () => {
      const storage = new MemoryStorage()
      storage.setItem('players', 'isto não é json')
      const onCorruptData = vi.fn()

      const store = createStore({
        persistence: persistence(storage, onCorruptData),
      })

      expect(store.getState().players).toEqual({})
      expect(onCorruptData).toHaveBeenCalledTimes(1)
      const [backupKey] = onCorruptData.mock.calls[0]
      expect(backupKey).toMatch(/^players-backup-\d+$/)
      expect(storage.getItem(backupKey)).toBe('isto não é json')
      expect(storage.getItem('players')).toBeNull()
    })

    it('avisa com backupKey null se não conseguir gravar o backup', () => {
      const storage = new MemoryStorage()
      storage.setItem('players', '{"v":99}')
      const failing: PersistenceOptions['storage'] = {
        getItem: (key) => storage.getItem(key),
        removeItem: (key) => storage.removeItem(key),
        setItem: () => {
          throw new Error('cota excedida')
        },
      }
      const onCorruptData = vi.fn()

      const store = createStore({
        persistence: persistence(failing, onCorruptData),
      })

      expect(onCorruptData).toHaveBeenCalledWith(null, expect.any(Error))
      // Sem cópia, os dados originais ficam onde estão e nada os sobrescreve
      expect(storage.getItem('players')).toBe('{"v":99}')
      store.getState().createPlayer('Alice')
      expect(storage.getItem('players')).toBe('{"v":99}')
    })
  })
})
