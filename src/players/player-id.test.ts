import { describe, expect, it } from 'vitest'
import { randomPlayerId, uniquePlayerId } from './player-id'

describe('randomPlayerId', () => {
  it('gera 6 caracteres entre a-z e 0-9', () => {
    for (let i = 0; i < 200; i++) {
      expect(randomPlayerId()).toMatch(/^[a-z0-9]{6}$/)
    }
  })

  it('cobre o alfabeto inteiro, do primeiro ao último caractere', () => {
    expect(randomPlayerId(() => 0)).toBe('aaaaaa')
    expect(randomPlayerId(() => 0.999999)).toBe('999999')
  })

  it('não repete em uma base do tamanho esperado', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => randomPlayerId()))
    // Tolerância de 1 repetição: a chance de haver alguma é de ~0,02%
    expect(ids.size).toBeGreaterThanOrEqual(999)
  })
})

describe('uniquePlayerId', () => {
  it('sorteia de novo enquanto o id já existir', () => {
    const sequence = ['abc123', 'abc123', 'xyz789']
    const taken = new Set(['abc123'])
    expect(
      uniquePlayerId(
        (id) => taken.has(id),
        () => sequence.shift() as string
      )
    ).toBe('xyz789')
  })

  it('desiste com erro se o gerador só devolve ids repetidos', () => {
    expect(() =>
      uniquePlayerId(
        () => true,
        () => 'igual'
      )
    ).toThrow()
  })
})
