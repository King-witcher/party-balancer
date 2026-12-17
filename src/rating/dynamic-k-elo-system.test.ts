import { describe, expect, it } from 'vitest'
import {
  type DynamicKRating,
  DynamicKSystem,
  type DynamicKSystemConfig,
} from './dynamic-k-elo-system'

// Mesma configuração usada pela aplicação (src/rating/index.ts)
const CONFIG: DynamicKSystemConfig = {
  initialK: 100,
  initialPower: 1500,
  kDecayFactor: 0.11,
  leastKValue: 40,
  kThreshold: 90,
}

const system = new DynamicKSystem(CONFIG)

function team(...powers: number[]): DynamicKRating[] {
  return powers.map((power) => ({ power, kFactor: 100 }))
}

describe('DynamicKSystem', () => {
  it('rating inicial vem da configuração', () => {
    expect(system.getInitialRating()).toEqual({ power: 1500, kFactor: 100 })
  })

  describe('expectedTeams', () => {
    it('é 0,5 para times iguais', () => {
      expect(system.expectedTeams(team(1500, 1600), team(1600, 1500))).toBe(0.5)
    })

    it('é simétrico', () => {
      const a = team(1500, 1700, 1400)
      const b = team(1450, 1550, 1500)
      expect(
        system.expectedTeams(a, b) + system.expectedTeams(b, a)
      ).toBeCloseTo(1, 12)
    })

    it('usa a média dos times na fórmula do Elo', () => {
      // Diferença de 400 nas médias: 10:1
      expect(
        system.expectedTeams(team(1900, 1900), team(1500, 1500))
      ).toBeCloseTo(10 / 11, 12)
      expect(system.expectedTeams(team(1500), team(1600))).toBeLessThan(0.5)
    })
  })

  describe('computeTeams', () => {
    it('vencedores ganham e perdedores perdem K * (resultado - esperado)', () => {
      const [winners, losers] = system.computeTeams(
        team(1500, 1500),
        team(1500, 1500),
        1
      )
      for (const p of winners) expect(p.power).toBeCloseTo(1550, 10)
      for (const p of losers) expect(p.power).toBeCloseTo(1450, 10)
    })

    it('é soma zero quando os Ks são iguais', () => {
      const first = team(1520, 1610, 1400)
      const second = team(1580, 1490, 1500)
      const [a, b] = system.computeTeams(first, second, 1)
      const before = [...first, ...second].reduce((s, p) => s + p.power, 0)
      const after = [...a, ...b].reduce((s, p) => s + p.power, 0)
      expect(after).toBeCloseTo(before, 10)
    })

    it('a zebra ganha mais do que o favorito', () => {
      const [underdog] = system.computeTeams(team(1400), team(1600), 1)
      const [favorite] = system.computeTeams(team(1600), team(1400), 1)
      expect(underdog[0].power - 1400).toBeGreaterThan(favorite[0].power - 1600)
    })

    it('não muta os ratings recebidos', () => {
      const first = team(1500)
      const second = team(1500)
      system.computeTeams(first, second, 1)
      expect(first).toEqual(team(1500))
      expect(second).toEqual(team(1500))
    })

    it('K decai em direção a leastKValue sem nunca ficar abaixo dele', () => {
      let first = team(1500)
      let second = team(1500)
      let previousK = 100
      for (let i = 0; i < 200; i++) {
        ;[first, second] = system.computeTeams(first, second, i % 2)
        const k = first[0].kFactor
        expect(k).toBeLessThanOrEqual(previousK)
        expect(k).toBeGreaterThanOrEqual(CONFIG.leastKValue)
        expect(second[0].kFactor).toBe(k)
        previousK = k
      }
      expect(previousK).toBeCloseTo(CONFIG.leastKValue, 5)
    })

    it('primeiro decaimento: 100 - (100 - 40) * 0,11', () => {
      const [[p]] = system.computeTeams(team(1500), team(1500), 1)
      expect(p.kFactor).toBeCloseTo(93.4, 10)
    })

    it('K abaixo do mínimo sobe para leastKValue', () => {
      const [[p]] = system.computeTeams(
        [{ power: 1500, kFactor: 10 }],
        [{ power: 1500, kFactor: 10 }],
        1
      )
      expect(p.kFactor).toBe(CONFIG.leastKValue)
    })
  })

  describe('validação dos times', () => {
    it('lança erro com time vazio', () => {
      expect(() => system.computeTeams([], team(1500), 1)).toThrow()
      expect(() => system.computeTeams(team(1500), [], 1)).toThrow()
      expect(() => system.expectedTeams([], [])).toThrow()
    })

    it('lança erro com times de tamanhos diferentes', () => {
      expect(() =>
        system.computeTeams(team(1500), team(1500, 1500), 1)
      ).toThrow()
      expect(() => system.expectedTeams(team(1500, 1500), team(1500))).toThrow()
    })
  })

  describe('isCalibrated', () => {
    it('considera calibrado quem tem K até kThreshold (inclusive)', () => {
      expect(system.isCalibrated({ power: 1500, kFactor: 90 })).toBe(true)
      expect(system.isCalibrated({ power: 1500, kFactor: 40 })).toBe(true)
      expect(system.isCalibrated({ power: 1500, kFactor: 90.01 })).toBe(false)
      expect(system.isCalibrated(system.getInitialRating())).toBe(false)
    })
  })
})
