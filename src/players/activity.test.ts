import { describe, expect, it } from 'vitest'
import { daysSince, formatDuration, formatElapsed } from './activity'

describe('daysSince', () => {
  it('conta dias de calendário, não períodos de 24 h', () => {
    const now = new Date(2026, 5, 15, 0, 30)
    expect(daysSince(new Date(2026, 5, 14, 23, 50), now)).toBe(1)
    expect(daysSince(new Date(2026, 5, 15, 0, 5), now)).toBe(0)
  })

  it('datas futuras contam como hoje', () => {
    expect(daysSince(new Date(2026, 5, 20), new Date(2026, 5, 15))).toBe(0)
  })
})

it.each([
  [0, 'menos de 1 dia', 'hoje'],
  [1, '1 dia', 'há 1 dia'],
  [60, '60 dias', 'há 60 dias'],
  [61, '2 meses', 'há 2 meses'],
  [400, '13 meses', 'há 13 meses'],
  [800, '2 anos', 'há 2 anos'],
])('%i dias', (days, duration, elapsed) => {
  expect(formatDuration(days)).toBe(duration)
  expect(formatElapsed(days)).toBe(elapsed)
})
