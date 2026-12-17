import z from 'zod'

export const ratingSchema = z.object({
  power: z.number(),
  kFactor: z.number(),
})

/** Fonte única do formato de um jogador. */
export const playerSchema = z.object({
  /** Identificador estável: o nome pode mudar sem afetar times e seleção. */
  id: z.string().min(1),
  name: z.string().trim().min(1, 'O nome é obrigatório.'),
  rating: ratingSchema,
  /** Última atividade: cadastro ou última partida registrada. */
  date: z.date(),
  /** `null` para quem foi cadastrado antes de esta data ser gravada. */
  createdAt: z.date().nullable(),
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
