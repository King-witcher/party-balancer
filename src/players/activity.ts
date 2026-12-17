import { differenceInCalendarDays } from 'date-fns'

const DAYS_PER_MONTH = 365.25 / 12

/** Dias de calendário desde `date`; nunca negativo. */
export function daysSince(date: Date, now: Date = new Date()): number {
  return Math.max(0, differenceInCalendarDays(now, date))
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

/**
 * Duração curta. Conta em dias até dois meses, a faixa em que eles fazem
 * diferença para decidir se alguém está inativo.
 */
export function formatDuration(days: number): string {
  if (days < 1) return 'menos de 1 dia'
  if (days <= 60) return plural(days, 'dia', 'dias')
  const months = Math.floor(days / DAYS_PER_MONTH)
  if (months < 24) return plural(months, 'mês', 'meses')
  return plural(Math.floor(months / 12), 'ano', 'anos')
}

export function formatElapsed(days: number): string {
  return days < 1 ? 'hoje' : `há ${formatDuration(days)}`
}
