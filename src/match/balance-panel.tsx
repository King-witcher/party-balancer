import { useMemo } from 'react'
import { RulerDimensionLine, Scale, Shuffle } from 'lucide-react'
import { PopoverClose } from '@radix-ui/react-popover'
import { toast } from 'sonner'
import {
  useAppActions,
  useAppStore,
  useIsFull,
  useSelectedPlayerIds,
  useTeams,
} from '@/app/store'
import type { Player } from '@/players/player'
import { ratingSystem, winProbability } from '@/rating'
import { Button } from '@/shared/ui/button'
import { Panel } from '@/shared/ui/panel'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import type { Side, Team } from './balancing'

export function BalancePanel() {
  const teams = useTeams()
  const players = useAppStore((s) => s.players)
  const isFull = useIsFull()
  const selectedPlayers = useSelectedPlayerIds()
  const { balance, shuffle, recordResult } = useAppActions()

  function handleComputeResult(winner: Side) {
    try {
      recordResult(winner)
      toast.success('Match result computed successfully!')
    } catch (error) {
      toast.error(
        `Falha ao computar resultado: ${error instanceof Error ? error.message : String(error)}`,
        { closeButton: true }
      )
    }
  }

  // Só há probabilidade com os 10 jogadores escalados
  const blueOdds = useMemo(() => {
    const resolve = (team: Team): Player[] | null => {
      const result: Player[] = []
      for (const id of team) {
        const player = id === null ? undefined : players[id]
        if (!player) return null
        result.push(player)
      }
      return result
    }
    const blue = resolve(teams.blue)
    const red = resolve(teams.red)
    if (!blue || !red) return null
    return winProbability(ratingSystem, blue, red)
  }, [teams, players])

  return (
    <Panel className="w-full flex flex-col gap-4">
      <h2 className="text-3xl font-normal text-center text-foreground">
        Balanceamento
      </h2>

      {!isFull ? (
        <div className="text-center text-muted-foreground py-2">
          Selecione todos os jogadores para sortear ou balancear as equipes
        </div>
      ) : (
        <div className="flex items-center">
          {/* Blue Team */}
          <div className="w-1/2 text-center">
            <div className="font-bold text-xl text-blue-400">Blue Team</div>
            <div className="text-2xl font-bold">
              {blueOdds ? `${Math.round(blueOdds * 100)}%` : '50%'}
            </div>
          </div>

          {/* Divider */}
          <div className="text-2xl font-semibold text-muted-foreground">vs</div>

          {/* Red Team */}
          <div className="w-1/2 text-center">
            <div className="font-bold text-xl text-red-400">Red Team</div>
            <div className="text-2xl font-bold">
              {blueOdds ? `${Math.round((1 - blueOdds) * 100)}%` : '50%'}
            </div>
          </div>
        </div>
      )}

      {/* Probability Bar */}
      <div className="h-4 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-blue-600 to-red-600 transition-all duration-300"
          style={{
            width: `${blueOdds ? Math.round(blueOdds * 100) : selectedPlayers.length * 10}%`,
          }}
        />
      </div>
      {isFull && (
        <div className="flex flex-col sm:flex-row gap-4 mt-4">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                size="lg"
                className="bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 text-white"
              >
                <Scale />
                Balancear
              </Button>
            </PopoverTrigger>
            <PopoverContent className="flex flex-col gap-2">
              <h3 className="text-md font-medium text-center mb-1">
                Preservar as lanes escolhidas?
              </h3>
              <div className="flex gap-2">
                <Button
                  onClick={() => balance('soft')}
                  className="flex-1 bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 text-white"
                >
                  Preservar
                </Button>
                <Button
                  onClick={() => balance('hard')}
                  className="flex-1 bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-800 hover:to-orange-700 text-white"
                >
                  Ignorar
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <Button
            size="lg"
            onClick={shuffle}
            className="bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 text-white"
          >
            <Shuffle />
            Sortear
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                size="lg"
                className="bg-gradient-to-r ml-auto from-purple-600 to-indigo-700 hover:from-purple-700 hover:to-indigo-800 text-white"
              >
                <RulerDimensionLine />
                Computar resultado
              </Button>
            </PopoverTrigger>
            <PopoverContent className="flex flex-col gap-2">
              <h3 className="text-md font-medium text-center mb-1">
                Escolha o vencedor
              </h3>
              <div className="flex gap-2">
                <PopoverClose asChild>
                  <Button
                    onClick={() => handleComputeResult('blue')}
                    className="flex-1 bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 text-white"
                  >
                    Ordem
                  </Button>
                </PopoverClose>

                <PopoverClose asChild>
                  <Button
                    onClick={() => handleComputeResult('red')}
                    className="flex-1 bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-800 hover:to-orange-700 text-white"
                  >
                    Caos
                  </Button>
                </PopoverClose>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      )}
    </Panel>
  )
}
