import z from 'zod'

export const ratingSchema = z.object({
  power: z.number(),
  kFactor: z.number(),
})

/** Fonte única do formato de um jogador. */
export const playerSchema = z.object({
  /** Identificador estável: o nome pode mudar sem afetar times e seleção. */
  id: z.string().min(1),
  name: z.string().trim().min(1, 'Name is required'),
  rating: ratingSchema,
  /** Data da última atualização do rating. */
  date: z.date(),
})

export type Player = z.infer<typeof playerSchema>
export type PlayerId = Player['id']
export type PlayersMap = Record<PlayerId, Player>

/** Busca um jogador pelo nome sem diferenciar maiúsculas/minúsculas. */
export function findPlayerByName(
  players: Iterable<Player>,
  name: string
): Player | undefined {
  const normalized = name.trim().toLowerCase()
  for (const player of players) {
    if (player.name.toLowerCase() === normalized) return player
  }
  return undefined
}
