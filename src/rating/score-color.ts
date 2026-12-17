/** Classe de cor do texto para uma pontuação; `fallback` cobre a faixa média. */
export function getScoreColor(
  power: number,
  fallback = 'text-muted-foreground'
): string {
  if (power > 1700) return 'text-red-500'
  if (power > 1650) return 'text-orange-400'
  if (power > 1600) return 'text-yellow-400'
  if (power < 1400) return 'text-amber-900'
  return fallback
}
