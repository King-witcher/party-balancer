import { ISerializer } from '@/lib/serialization'
import { PlayerRow } from '@/types/player'
import { ReactNode, useEffect, useMemo, useState } from 'react'
import { findPlayerByName, PlayerStoreContext } from './player-store-context'
import z from 'zod'

export type PlayersMap = Record<string, PlayerRow>

type Props = {
  serializer: ISerializer<PlayerRow[]>
  children?: ReactNode
}

const PLAYERS_KEY = 'players'

const playerSchema = z.object({
  name: z.string(),
  k: z.number(),
  score: z.number(),
  date: z.date(),
})

const schema = z.array(playerSchema)

export function LocalStoragePlayerStoreProvider({
  children,
  serializer,
}: Props) {
  const [playersMap, setPlayersMap] = useState<PlayersMap>(() => {
    const stored = localStorage.getItem(PLAYERS_KEY)
    try {
      const parsed = stored ? serializer.deserialize(stored) : []
      const validated = schema.parse(parsed)
      return Object.fromEntries(
        validated.map((player) => [player.name, player])
      )
    } catch (e) {
      console.error(e)
      // Preserva os dados ilegíveis antes de recomeçar, para não perdê-los.
      const backupKey = `${PLAYERS_KEY}-backup-${Date.now()}`
      if (stored) localStorage.setItem(backupKey, stored)
      localStorage.removeItem(PLAYERS_KEY)
      alert(
        stored
          ? `Falha ao carregar os jogadores salvos. Começando com uma lista vazia. Os dados antigos foram preservados no localStorage, na chave "${backupKey}".`
          : 'Falha ao carregar os jogadores salvos. Começando com uma lista vazia.'
      )
      return {}
    }
  })

  const playersList = useMemo(() => Object.values(playersMap), [playersMap])

  useEffect(
    function syncToLocalStorage() {
      localStorage.setItem(PLAYERS_KEY, serializer.serialize(playersList))
    },
    [playersList, serializer]
  )

  async function create(row: PlayerRow) {
    const existing = findPlayerByName(playersList, row.name)
    if (existing) {
      throw new Error(`O jogador "${existing.name}" já existe.`)
    }

    setPlayersMap((prev) => ({
      ...prev,
      [row.name]: row,
    }))
  }

  async function update(name: string, newData: PlayerRow) {
    if (name === newData.name) {
      setPlayersMap((prev) => ({
        ...prev,
        [name]: newData,
      }))
      return
    }

    // Renomear para o nome de outro jogador apagaria os dados dele.
    const conflict = findPlayerByName(playersList, newData.name)
    if (conflict && conflict.name !== name) {
      throw new Error(`O jogador "${conflict.name}" já existe.`)
    }

    setPlayersMap((prev) => {
      const { [name]: _, ...withoutOld } = prev
      return {
        ...withoutOld,
        [newData.name]: newData,
      }
    })
  }

  async function deletePlayer(name: string) {
    setPlayersMap((prev) => {
      const { [name]: _, ...rest } = prev
      return rest
    })
  }

  async function importPlayers(players: PlayerRow[]) {
    const validated = z.array(playerSchema).parse(players)
    const newMap = Object.fromEntries(
      validated.map((player) => [player.name, player])
    )
    setPlayersMap(newMap)
  }

  return (
    <PlayerStoreContext
      value={{
        playersMap,
        playersList,
        create,
        update,
        delete: deletePlayer,
        import: importPlayers,
      }}
    >
      {children}
    </PlayerStoreContext>
  )
}
