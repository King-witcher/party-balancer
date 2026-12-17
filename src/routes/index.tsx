import { createFileRoute } from '@tanstack/react-router'
import { MatchActions } from '@/match/match-actions'
import { MatchupHeader } from '@/match/matchup-header'
import { PlayerPool } from '@/match/player-pool'
import { TeamColumn } from '@/match/team-column'

export const Route = createFileRoute('/')({
  component: MatchPage,
})

/**
 * Seleção: times nas laterais, jogadores no centro, ações embaixo. As três
 * colunas dividem as mesmas linhas da grade: os cabeçalhos terminam na mesma
 * altura, e os slots dos times começam e acabam junto com a lista de
 * jogadores. Em telas estreitas vira uma coluna só, com os times lado a lado.
 */
function MatchPage() {
  return (
    <main className="mx-auto grid w-full max-w-[1680px] grid-cols-2 gap-x-3 gap-y-5 p-4 [grid-template-areas:'head_head'_'blue_red'_'actions_actions'_'pool_pool'] sm:gap-x-6 sm:p-6 xl:h-[max(calc(100dvh-3.5rem),40rem)] xl:grid-cols-[19rem_minmax(0,1fr)_19rem] xl:grid-rows-[auto_minmax(0,42rem)_auto] xl:content-center xl:gap-y-4 2xl:grid-cols-[21rem_minmax(0,1fr)_21rem] xl:[grid-template-areas:'blue_head_red'_'blue_pool_red'_'actions_actions_actions']">
      <MatchupHeader className="[grid-area:head]" />
      <TeamColumn side="blue" className="[grid-area:blue]" />
      <TeamColumn side="red" className="[grid-area:red]" />
      <PlayerPool className="[grid-area:pool]" />
      <MatchActions className="[grid-area:actions]" />
    </main>
  )
}
