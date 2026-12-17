import { DynamicKRating, DynamicKSystem } from './dynamic-k-elo-system'
import { IRatingSystem } from './i-rating-system'

export * from './i-rating-system'
export * from './dynamic-k-elo-system'
export * from './operations'

/** Rating guardado em cada jogador (ver `Player.rating`). */
export type Rating = DynamicKRating
export type RatingSystem = IRatingSystem<Rating>

export const ratingSystem: RatingSystem = new DynamicKSystem({
  initialK: 100,
  initialPower: 1500,
  kDecayFactor: 0.11,
  leastKValue: 40,
  // Jogadores com K acima disso aparecem como "ranking impreciso"
  kThreshold: 90,
})
