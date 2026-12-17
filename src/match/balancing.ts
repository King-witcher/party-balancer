import type { PlayerId } from '@/players/player'

/*
 * Lógica pura de montagem de times: nada aqui conhece React ou o store.
 * Toda função recebe o estado e devolve um novo, sem mutar a entrada.
 */

export type Side = 'blue' | 'red'
export const SIDES: readonly Side[] = ['blue', 'red']

export const TEAM_SIZE = 5

export type Slot = PlayerId | null
/** Um time; o índice é a lane (Top, Jungle, Mid, ADC, Support). */
export type Team = [Slot, Slot, Slot, Slot, Slot]
export type Teams = Record<Side, Team>

export type SlotRef = { side: Side; index: number }

/** Pontuação de um jogador, usada para medir o equilíbrio. */
export type ScoreOf = (id: PlayerId) => number
/** Fonte de aleatoriedade (injetável para testes): número em [0, 1). */
export type RandomFn = () => number

export function emptyTeam(): Team {
  return [null, null, null, null, null]
}

export function emptyTeams(): Teams {
  return { blue: emptyTeam(), red: emptyTeam() }
}

export function isFull(teams: Teams): boolean {
  return SIDES.every((side) => teams[side].every((slot) => slot !== null))
}

/** Ids escalados, azul primeiro, na ordem das lanes. */
export function playersInTeams(teams: Teams): PlayerId[] {
  return [...teams.blue, ...teams.red].filter((id) => id !== null)
}

/** Próximo slot vago: preenche o lado azul inteiro antes do vermelho. */
export function firstEmptySlot(teams: Teams): SlotRef | null {
  for (const side of SIDES) {
    const index = teams[side].indexOf(null)
    if (index !== -1) return { side, index }
  }
  return null
}

/**
 * Coloca `id` no slot. Um jogador nunca fica em dois slots: se ele já
 * estava escalado em outro lugar, sai de lá.
 */
export function setSlot(
  teams: Teams,
  { side, index }: SlotRef,
  id: Slot
): Teams {
  const next: Teams = {
    blue: teams.blue.map((slot) =>
      id !== null && slot === id ? null : slot
    ) as Team,
    red: teams.red.map((slot) =>
      id !== null && slot === id ? null : slot
    ) as Team,
  }
  next[side][index] = id
  return next
}

/** Troca o conteúdo de dois slots (inclusive entre times). */
export function swapSlots(teams: Teams, a: SlotRef, b: SlotRef): Teams {
  const next: Teams = { blue: [...teams.blue], red: [...teams.red] }
  const fromA = teams[a.side][a.index]
  next[a.side][a.index] = teams[b.side][b.index]
  next[b.side][b.index] = fromA
  return next
}

/** Esvazia os slots cujos jogadores não existem mais. */
export function pruneTeams(
  teams: Teams,
  exists: (id: PlayerId) => boolean
): Teams {
  const prune = (team: Team): Team =>
    team.some((id) => id !== null && !exists(id))
      ? (team.map((id) => (id !== null && exists(id) ? id : null)) as Team)
      : team
  const blue = prune(teams.blue)
  const red = prune(teams.red)
  return blue === teams.blue && red === teams.red ? teams : { blue, red }
}

/** Diferença absoluta entre as somas de pontuação dos dois times. */
export function disparity(a: Team, b: Team, scoreOf: ScoreOf): number {
  const sum = (team: Team) =>
    team.reduce((total, id) => total + (id === null ? 0 : scoreOf(id)), 0)
  return Math.abs(sum(a) - sum(b))
}

/** Fisher-Yates; devolve um novo array. */
export function shuffled<T>(items: readonly T[], random: RandomFn): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/**
 * Balanceamento que ignora as lanes: testa todas as divisões dos 10
 * jogadores em dois times de 5 e fica com a de menor diferença. Os lados são
 * sorteados no fim. Sem os 10 jogadores, devolve os times como estão.
 */
export function hardBalance(
  teams: Teams,
  scoreOf: ScoreOf,
  random: RandomFn = Math.random
): Teams {
  if (!isFull(teams)) return teams

  // Embaralha antes para que empates não favoreçam sempre a mesma divisão
  const players = shuffled(playersInTeams(teams), random)

  let best: { a: Team; b: Team } | null = null
  let bestDisparity = Number.POSITIVE_INFINITY

  // O primeiro jogador fica fixo no time A (evita testar cada divisão duas
  // vezes); escolhe os outros 4 entre os 9 restantes.
  const n = players.length
  for (let j = 1; j < n - 3; j++) {
    for (let k = j + 1; k < n - 2; k++) {
      for (let l = k + 1; l < n - 1; l++) {
        for (let m = l + 1; m < n; m++) {
          const picked = new Set([0, j, k, l, m])
          const a = [...picked].map((i) => players[i]) as Team
          const b = players.filter((_, i) => !picked.has(i)) as Team
          const d = disparity(a, b, scoreOf)
          if (d < bestDisparity) {
            bestDisparity = d
            best = { a, b }
          }
        }
      }
    }
  }

  if (!best) return teams
  return random() < 0.5
    ? { blue: best.a, red: best.b }
    : { blue: best.b, red: best.a }
}

/**
 * Balanceamento que preserva as lanes: só troca jogadores da mesma lane entre
 * os times. A troca do Top é sorteada; as outras 4 lanes são escolhidas para
 * minimizar a diferença.
 */
export function softBalance(
  teams: Teams,
  scoreOf: ScoreOf,
  random: RandomFn = Math.random
): Teams {
  const swapTop = random() < 0.5

  let best = teams
  let bestDisparity = Number.POSITIVE_INFINITY

  for (let mask = 0; mask < 1 << (TEAM_SIZE - 1); mask++) {
    const swap = [swapTop, ...[0, 1, 2, 3].map((bit) => (mask >> bit) & 1)]
    const blue = teams.blue.map((id, lane) =>
      swap[lane] ? teams.red[lane] : id
    ) as Team
    const red = teams.red.map((id, lane) =>
      swap[lane] ? teams.blue[lane] : id
    ) as Team
    const d = disparity(blue, red, scoreOf)
    if (d < bestDisparity) {
      bestDisparity = d
      best = { blue, red }
    }
  }

  return best
}

/** Sorteia os jogadores escalados: os 5 primeiros vão para o azul. */
export function shuffleTeams(
  teams: Teams,
  random: RandomFn = Math.random
): Teams {
  const players = shuffled(playersInTeams(teams), random)
  const next = emptyTeams()
  players.forEach((id, i) => {
    if (i < TEAM_SIZE) next.blue[i] = id
    else if (i < TEAM_SIZE * 2) next.red[i - TEAM_SIZE] = id
  })
  return next
}
