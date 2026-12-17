/** Classe de cor do texto para uma pontuação, nas cores dos elos do jogo. */
export function getScoreColor(power: number): string {
  if (power > 1700) return 'text-tier-master'
  if (power > 1650) return 'text-tier-diamond'
  if (power > 1600) return 'text-tier-emerald'
  if (power < 1400) return 'text-tier-bronze'
  return 'text-tier-gold'
}
