import { describe, expect, it } from 'vitest'
import type { Player } from '@/players/player'
import { DynamicKSystem } from './dynamic-k-elo-system'
import {
  applyMatchResult,
  normalizeRatings,
  winProbability,
} from './operations'

const system = new DynamicKSystem({
  initialK: 100,
  initialPower: 1500,
  kDecayFactor: 0.11,
  leastKValue: 40,
  kThreshold: 90,
})

const OLD_DATE = new Date(2026, 2, 10)

function player(id: string, power: number, kFactor = 100): Player {
  return {
    id,
    name: id.toUpperCase(),
    rating: { power, kFactor },
    date: OLD_DATE,
    createdAt: OLD_DATE,
  }
}

describe('winProbability', () => {
  it('é 0,5 entre times iguais', () => {
    expect(
      winProbability(system, [player('a', 1500)], [player('b', 1500)])
    ).toBe(0.5)
  })

  it('favorece o time mais forte e é complementar', () => {
    const strong = [player('a', 1700), player('b', 1600)]
    const weak = [player('c', 1500), player('d', 1400)]
    const p = winProbability(system, strong, weak)
    expect(p).toBeGreaterThan(0.5)
    expect(p + winProbability(system, weak, strong)).toBeCloseTo(1, 12)
  })
})

describe('applyMatchResult', () => {
  it('devolve vencedores e depois perdedores, com ratings e data atualizados', () => {
    const winners = [player('a', 1500), player('b', 1500)]
    const losers = [player('c', 1500), player('d', 1500)]
    const date = new Date(2026, 5, 1)

    const result = applyMatchResult(system, winners, losers, date)

    expect(result.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(result.map((p) => p.name)).toEqual(['A', 'B', 'C', 'D'])
    for (const p of result.slice(0, 2)) expect(p.rating.power).toBeCloseTo(1550)
    for (const p of result.slice(2)) expect(p.rating.power).toBeCloseTo(1450)
    for (const p of result) {
      expect(p.rating.kFactor).toBeCloseTo(93.4)
      expect(p.date).toBe(date)
    }
  })

  it('não muta os jogadores recebidos', () => {
    const winners = [player('a', 1500)]
    const losers = [player('b', 1500)]
    applyMatchResult(system, winners, losers, new Date())
    expect(winners).toEqual([player('a', 1500)])
    expect(losers).toEqual([player('b', 1500)])
  })
})

describe('normalizeRatings', () => {
  it('lista vazia devolve diff 0', () => {
    const players: Player[] = []
    const result = normalizeRatings(players, 1500)
    expect(result.diff).toBe(0)
    expect(result.players).toEqual([])
  })

  it('a média volta ao alvo e diff é o quanto foi subtraído', () => {
    const players = [
      player('a', 1700, 60),
      player('b', 1600),
      player('c', 1350),
    ]
    const result = normalizeRatings(players, 1500)

    expect(result.diff).toBeCloseTo(50)
    const average =
      result.players.reduce((s, p) => s + p.rating.power, 0) /
      result.players.length
    expect(average).toBeCloseTo(1500)
    expect(result.players.map((p) => p.rating.power)).toEqual([
      1650, 1550, 1300,
    ])
    // Só a pontuação muda
    expect(result.players[0]).toMatchObject({
      id: 'a',
      name: 'A',
      date: OLD_DATE,
      createdAt: OLD_DATE,
      rating: { kFactor: 60 },
    })
    // Não muta a entrada
    expect(players[0].rating.power).toBe(1700)
  })

  it('diff negativo quando a média está abaixo do alvo', () => {
    const result = normalizeRatings(
      [player('a', 1400), player('b', 1500)],
      1500
    )
    expect(result.diff).toBe(-50)
    expect(result.players.map((p) => p.rating.power)).toEqual([1450, 1550])
  })
})
