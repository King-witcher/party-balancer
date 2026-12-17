import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Player } from '@/players/player'
import { DynamicKSystem } from '@/rating/dynamic-k-elo-system'
import { applyMatchResult } from '@/rating/operations'
import { JsonSerializer } from './json-serializer'
import { VersionedSerializer } from './versioned-serializer'

function idGenerator(): () => string {
  let next = 0
  return () => `gen-${++next}`
}

function createSerializer() {
  return new VersionedSerializer(new JsonSerializer(), idGenerator())
}

function sameDay(a: Date, b: Date) {
  expect([a.getFullYear(), a.getMonth(), a.getDate()]).toEqual([
    b.getFullYear(),
    b.getMonth(),
    b.getDate(),
  ])
}

describe('VersionedSerializer', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  describe('v5 (formato atual)', () => {
    it('ida e volta preserva ids, nomes, ratings (2 casas) e o dia', () => {
      const serializer = createSerializer()
      const players: Player[] = [
        {
          id: 'abc',
          name: 'Ana',
          rating: { power: 1523.456, kFactor: 93.4 },
          date: new Date(2026, 5, 15, 14, 30),
          createdAt: new Date(2026, 3, 2, 9),
        },
        {
          id: 'def',
          name: 'Bruno da Silva',
          rating: { power: 1477.004, kFactor: 40 },
          date: new Date(2026, 2, 1, 0, 0),
          createdAt: null,
        },
      ]

      const restored = serializer.deserialize(serializer.serialize(players))

      expect(restored.map((p) => [p.id, p.name, p.rating])).toEqual([
        ['abc', 'Ana', { power: 1523.46, kFactor: 93.4 }],
        ['def', 'Bruno da Silva', { power: 1477, kFactor: 40 }],
      ])
      sameDay(restored[0].date, players[0].date)
      sameDay(restored[1].date, players[1].date)
      sameDay(restored[0].createdAt as Date, new Date(2026, 3, 2))
      expect(restored[1].createdAt).toBeNull()
    })

    it('grava no formato {v: 5, d: [[id, nome, power, k, dia, cadastro]]}', () => {
      const serializer = createSerializer()
      const json = serializer.serialize([
        {
          id: 'x',
          name: 'Xis',
          rating: { power: 1500, kFactor: 100 },
          date: new Date(2026, 2, 3, 12),
          createdAt: new Date(2026, 2, 2, 12),
        },
      ])
      expect(JSON.parse(json)).toEqual({
        v: 5,
        d: [['x', 'Xis', 1500, 100, 2, 1]],
      })
    })

    it('datas anteriores à época também fazem a ida e volta', () => {
      const serializer = createSerializer()
      const date = new Date(2025, 11, 25, 18)
      const [restored] = serializer.deserialize(
        serializer.serialize([
          {
            id: 'a',
            name: 'A',
            rating: { power: 1, kFactor: 1 },
            date,
            createdAt: date,
          },
        ])
      )
      sameDay(restored.date, date)
    })

    it('regressão: o decaimento do K não é desfeito pelo arredondamento', () => {
      const serializer = createSerializer()
      const [restored] = serializer.deserialize(
        serializer.serialize([
          {
            id: 'a',
            name: 'A',
            rating: { power: 1500, kFactor: 43.56 },
            date: new Date(2026, 3, 1),
            createdAt: null,
          },
        ])
      )
      expect(restored.rating.kFactor).toBe(43.56)
    })

    it('regressão: partidas salvas e recarregadas continuam fazendo o K decair', () => {
      const serializer = createSerializer()
      const system = new DynamicKSystem({
        initialK: 100,
        initialPower: 1500,
        kDecayFactor: 0.11,
        leastKValue: 40,
        kThreshold: 90,
      })
      const date = new Date(2026, 3, 1)
      let players: Player[] = [
        {
          id: 'a',
          name: 'A',
          rating: { power: 1500, kFactor: 44 },
          date,
          createdAt: null,
        },
        {
          id: 'b',
          name: 'B',
          rating: { power: 1500, kFactor: 44 },
          date,
          createdAt: null,
        },
      ]
      for (let i = 0; i < 10; i++) {
        players = applyMatchResult(system, [players[0]], [players[1]], date)
        players = serializer.deserialize(serializer.serialize(players))
      }
      // Sem arredondamento: 40 + 4 * 0,89^10 ≈ 41,25
      expect(players[0].rating.kFactor).toBeLessThan(41.5)
      expect(players[0].rating.kFactor).toBeGreaterThanOrEqual(40)
    })
  })

  describe('formatos antigos', () => {
    it('lê a v1 (registro por nome: {name, k, score})', () => {
      vi.useFakeTimers({ now: new Date(2026, 4, 20, 10) })
      const serializer = createSerializer()
      const players = serializer.deserialize(
        JSON.stringify({
          Ana: { name: 'Ana', k: 50, score: 1600 },
          Beto: { name: 'Beto', k: 100, score: 1400 },
        })
      )
      expect(players).toEqual([
        {
          id: 'gen-1',
          name: 'Ana',
          rating: { power: 1600, kFactor: 50 },
          date: new Date(2026, 4, 20, 10),
          createdAt: null,
        },
        {
          id: 'gen-2',
          name: 'Beto',
          rating: { power: 1400, kFactor: 100 },
          date: new Date(2026, 4, 20, 10),
          createdAt: null,
        },
      ])
    })

    it('rejeita a v1 quando a chave difere do nome', () => {
      const serializer = createSerializer()
      expect(() =>
        serializer.deserialize(
          JSON.stringify({ Ana: { name: 'Outra', k: 50, score: 1600 } })
        )
      ).toThrow()
    })

    it('lê a v2 ({v: 2, d: [[nome, score, k]]})', () => {
      vi.useFakeTimers({ now: new Date(2026, 4, 20, 10) })
      const serializer = createSerializer()
      const players = serializer.deserialize(
        JSON.stringify({
          v: 2,
          d: [
            ['Ana', 1600, 50],
            ['Beto', 1400, 100],
          ],
        })
      )
      expect(players).toEqual([
        {
          id: 'gen-1',
          name: 'Ana',
          rating: { power: 1600, kFactor: 50 },
          date: new Date(2026, 4, 20, 10),
          createdAt: null,
        },
        {
          id: 'gen-2',
          name: 'Beto',
          rating: { power: 1400, kFactor: 100 },
          date: new Date(2026, 4, 20, 10),
          createdAt: null,
        },
      ])
    })

    it('lê a v4 ({v: 4, d: [[id, nome, power, k, dia]]}) sem data de cadastro', () => {
      const [player] = createSerializer().deserialize(
        '{"v":4,"d":[["abc","Ana",1523.46,93.4,10]]}'
      )
      expect(player).toMatchObject({
        id: 'abc',
        name: 'Ana',
        rating: { power: 1523.46, kFactor: 93.4 },
        createdAt: null,
      })
      sameDay(player.date, new Date(2026, 2, 11))
    })

    it('lê a v3 ({v: 3, d: [[nome, score, k, dia]]})', () => {
      const serializer = createSerializer()
      const players = serializer.deserialize(
        JSON.stringify({
          v: 3,
          d: [
            ['Ana', 1600.5, 50, 0],
            ['Beto', 1400, 100, 10],
          ],
        })
      )
      expect(players.map((p) => [p.id, p.name, p.rating])).toEqual([
        ['gen-1', 'Ana', { power: 1600.5, kFactor: 50 }],
        ['gen-2', 'Beto', { power: 1400, kFactor: 100 }],
      ])
      sameDay(players[0].date, new Date(2026, 2, 1))
      sameDay(players[1].date, new Date(2026, 2, 11))
    })
  })

  it('lança erro com dados desconhecidos', () => {
    const serializer = createSerializer()
    expect(() => serializer.deserialize('{"v":6,"d":[]}')).toThrow()
    expect(() => serializer.deserialize('[1, 2, 3]')).toThrow()
    expect(() => serializer.deserialize('"texto"')).toThrow()
    expect(() => serializer.deserialize('não é json')).toThrow()
  })

  describe('fuso horário com horário de verão', () => {
    const originalTZ = process.env.TZ

    afterEach(() => {
      if (originalTZ === undefined) delete process.env.TZ
      else process.env.TZ = originalTZ
      vi.resetModules()
    })

    // Regressão: o dia era calculado em hora local somando múltiplos de 24 h.
    // Quando a época (1/3/2026) e a data caíam em lados diferentes de uma
    // mudança de horário de verão, a data voltava como o dia anterior (em
    // Sydney o horário de verão termina em 5/4/2026).
    it('sanidade: trocar process.env.TZ muda o fuso do processo', () => {
      process.env.TZ = 'Australia/Sydney'
      // Junho: AEST (UTC+10); janeiro: AEDT (UTC+11)
      expect(new Date(2026, 5, 15).getTimezoneOffset()).toBe(-600)
      expect(new Date(2026, 0, 15).getTimezoneOffset()).toBe(-660)
    })

    it('preserva o dia em Australia/Sydney', async () => {
      process.env.TZ = 'Australia/Sydney'
      vi.resetModules()
      const { VersionedSerializer: Fresh } = await import(
        './versioned-serializer'
      )
      const serializer = new Fresh(new JsonSerializer(), idGenerator())
      const date = new Date(2026, 5, 15, 12)
      const [restored] = serializer.deserialize(
        serializer.serialize([
          {
            id: 'a',
            name: 'A',
            rating: { power: 1, kFactor: 1 },
            date,
            createdAt: date,
          },
        ])
      )
      sameDay(restored.date, date)
    })
  })
})
