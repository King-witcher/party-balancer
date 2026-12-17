import { createFileRoute } from '@tanstack/react-router'
import { BalancePanel } from '@/match/balance-panel'
import { SimulatorPanel } from '@/match/simulator-panel'
import { InspectorPanel } from '@/players/inspector-panel'
import { PlayersPanel } from '@/players/players-panel'

export const Route = createFileRoute('/')({
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <div className="w-full h-dvh p-4 flex gap-4 bg-background text-foreground">
      {/* Players list */}
      <div className="self-stretch shrink-0">
        <PlayersPanel />
      </div>

      {/* Center container */}
      <div className="flex flex-1 justify-center items-center">
        <div className="flex flex-col gap-4">
          <BalancePanel />
          <SimulatorPanel />
        </div>
      </div>

      <div className="self-stretch shrink-0">
        <InspectorPanel className="h-full" />
      </div>
    </div>
  )
}
