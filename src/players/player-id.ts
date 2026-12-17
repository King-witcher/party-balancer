const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'
const LENGTH = 6
const MAX_ATTEMPTS = 100

/**
 * Id curto e aleatório. São 36^6 (cerca de 2 bilhões) de combinações: em uma
 * base de 1000 jogadores, a chance de dois ids iguais é de ~0,02%. Quem gera
 * ids usa `uniquePlayerId`, que elimina também esse resto.
 */
export function randomPlayerId(random: () => number = Math.random): string {
  let id = ''
  for (let i = 0; i < LENGTH; i++) {
    id += ALPHABET[Math.floor(random() * ALPHABET.length)]
  }
  return id
}

/** Sorteia ids com `generate` até sair um que `isTaken` não conheça. */
export function uniquePlayerId(
  isTaken: (id: string) => boolean,
  generate: () => string = randomPlayerId
): string {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const id = generate()
    if (!isTaken(id)) return id
  }
  throw new Error('Não foi possível gerar um id único para o jogador.')
}
