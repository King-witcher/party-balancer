import type { Player } from '@/players/player'
import type { DynamicKRating } from './dynamic-k-elo-system'
import type { IRatingSystem } from './i-rating-system'

type System = IRatingSystem<DynamicKRating>

/** Probabilidade de `first` vencer `second`. */
export function winProbability(
  system: System,
  first: Player[],
  second: Player[]
): number {
  return system.expectedTeams(
    first.map((p) => p.rating),
    second.map((p) => p.rating)
  )
}

/** Devolve os jogadores da partida com os ratings já atualizados. */
export function applyMatchResult(
  system: System,
  winners: Player[],
  losers: Player[],
  date: Date = new Date()
): Player[] {
  const [newWinners, newLosers] = system.computeTeams(
    winners.map((p) => p.rating),
    losers.map((p) => p.rating),
    1
  )
  return [
    ...winners.map((p, i) => ({ ...p, rating: newWinners[i], date })),
    ...losers.map((p, i) => ({ ...p, rating: newLosers[i], date })),
  ]
}

/**
 * Desloca todas as pontuações para que a média volte a `targetAverage`.
 * `diff` é o quanto foi subtraído de cada jogador.
 */
export function normalizeRatings(
  players: Player[],
  targetAverage: number
): { players: Player[]; diff: number } {
  if (players.length === 0) return { players, diff: 0 }

  const average =
    players.reduce((sum, p) => sum + p.rating.power, 0) / players.length
  const diff = average - targetAverage
  return {
    players: players.map((p) => ({
      ...p,
      rating: { ...p.rating, power: p.rating.power - diff },
    })),
    diff,
  }
}
