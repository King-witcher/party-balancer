import { useMemo, useState } from 'react'
import { usePlayerStore } from '@/contexts/player-store/player-store-context'

export type Team = [
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
]

export function useMatchBalancer() {
  const playerStore = usePlayerStore()

  const [blue, setBlue] = useState<Team>([null, null, null, null, null])
  const [red, setRed] = useState<Team>([null, null, null, null, null])

  // Quando jogadores são excluídos, importados ou a base é limpa, os slots
  // podem apontar para nomes que não existem mais. Ajusta o estado durante a
  // renderização (antes de os filhos renderizarem) para que nenhum componente
  // veja um nome órfão e quebre ao ler `playersMap[nome].score`.
  const [syncedMap, setSyncedMap] = useState(playerStore.playersMap)
  if (syncedMap !== playerStore.playersMap) {
    const map = playerStore.playersMap
    const clean = (team: Team) =>
      team.some((p) => p !== null && !map[p])
        ? (team.map((p) => (p !== null && map[p] ? p : null)) as Team)
        : team
    setSyncedMap(map)
    setBlue(clean)
    setRed(clean)
  }

  /** Mantém o jogador nos slots quando ele é renomeado. */
  function renamePlayer(oldName: string, newName: string) {
    const rename = (team: Team) =>
      team.includes(oldName)
        ? (team.map((p) => (p === oldName ? newName : p)) as Team)
        : team
    setBlue(rename)
    setRed(rename)
  }

  const isFull = useMemo(() => {
    return blue.every((p) => p !== null) && red.every((p) => p !== null)
  }, [blue, red])

  function setPlayer(
    team: 'blue' | 'red',
    index: number,
    player: string | null
  ) {
    if (team === 'blue') {
      setBlue((prev) => {
        const newTeam = [...prev] as typeof prev
        newTeam[index] = player || null
        return newTeam
      })
    } else {
      setRed((prev) => {
        const newTeam = [...prev] as typeof prev
        newTeam[index] = player || null
        return newTeam
      })
    }
  }

  function getDisparity(team1: Team, team2: Team) {
    const score1 = team1.reduce(
      (sum, player) =>
        sum + (player ? (playerStore.playersMap[player]?.score ?? 0) : 0),
      0
    )
    const score2 = team2.reduce(
      (sum, player) =>
        sum + (player ? (playerStore.playersMap[player]?.score ?? 0) : 0),
      0
    )
    return Math.abs(score1 - score2)
  }

  function hardBalance() {
    const involvedPlayers = [
      ...blue.filter((p) => p !== null),
      ...red.filter((p) => p !== null),
    ].sort(() => Math.random() - 0.5)

    if (involvedPlayers.length < 10) {
      console.warn('Not enough players to balance teams')
      return
    }

    // Balance the teams
    let bestDisparity = Number.POSITIVE_INFINITY
    let bestBlue: Team = [null, null, null, null, null]
    let bestRed: Team = [null, null, null, null, null]

    const i = 0
    for (let j = i + 1; j < involvedPlayers.length - 3; j++) {
      for (let k = j + 1; k < involvedPlayers.length - 2; k++) {
        for (let l = k + 1; l < involvedPlayers.length - 1; l++) {
          for (let m = l + 1; m < involvedPlayers.length; m++) {
            const team1 = [
              involvedPlayers[i],
              involvedPlayers[j],
              involvedPlayers[k],
              involvedPlayers[l],
              involvedPlayers[m],
            ] as Team
            const team2 = involvedPlayers.filter(
              (p) => !team1.includes(p)
            ) as Team

            const disparity = getDisparity(team1, team2)

            if (disparity < bestDisparity) {
              bestDisparity = disparity
              bestBlue = team1
              bestRed = team2
            }
          }
        }
      }
    }

    const coinflip = Math.random() < 0.5
    setBlue(coinflip ? bestBlue : bestRed)
    setRed(coinflip ? bestRed : bestBlue)
  }

  function softBalance() {
    const booleans = [false, true]
    const invertTop = Math.random() < 0.5
    let bestDisparity = Number.POSITIVE_INFINITY
    let bestBlue: Team = [null, null, null, null, null]
    let bestRed: Team = [null, null, null, null, null]
    for (const invertJungle of booleans) {
      for (const invertMid of booleans) {
        for (const invertBot of booleans) {
          for (const invertSupport of booleans) {
            const newBlue: Team = [
              invertTop ? red[0] : blue[0],
              invertJungle ? red[1] : blue[1],
              invertMid ? red[2] : blue[2],
              invertBot ? red[3] : blue[3],
              invertSupport ? red[4] : blue[4],
            ]
            const newRed: Team = [
              invertTop ? blue[0] : red[0],
              invertJungle ? blue[1] : red[1],
              invertMid ? blue[2] : red[2],
              invertBot ? blue[3] : red[3],
              invertSupport ? blue[4] : red[4],
            ]
            const disparity = getDisparity(newBlue, newRed)
            if (disparity < bestDisparity) {
              bestDisparity = disparity
              bestBlue = newBlue
              bestRed = newRed
            }
          }
        }
      }
    }

    setBlue(bestBlue)
    setRed(bestRed)
  }

  function shuffle() {
    const allPlayers = [...blue, ...red].filter((p) => p !== null)
    for (let i = allPlayers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[allPlayers[i], allPlayers[j]] = [allPlayers[j], allPlayers[i]]
    }
    const newBlue: Team = [null, null, null, null, null]
    const newRed: Team = [null, null, null, null, null]
    for (let i = 0; i < Math.min(allPlayers.length, 5); i++) {
      newBlue[i] = allPlayers[i]
    }
    for (let i = 5; i < Math.min(allPlayers.length, 10); i++) {
      newRed[i - 5] = allPlayers[i]
    }
    setBlue(newBlue)
    setRed(newRed)
  }

  function getTeamsText(): string {
    return `Blue:\n${blue.join('\n')}\n\nRed:\n${red.join('\n')}`
  }

  return {
    blue,
    red,
    isFull,
    setPlayer,
    renamePlayer,
    hardBalance,
    softBalance,
    shuffle,
    getTeamsText,
  }
}
