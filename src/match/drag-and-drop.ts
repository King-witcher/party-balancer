import z from 'zod'
import type { DragEvent } from 'react'

/*
 * Formato único do arrastar-e-soltar de jogadores entre a lista lateral e os
 * slots dos times.
 */

const MIME = 'application/x-party-balancer-player'

const payloadSchema = z.object({
  playerId: z.string().min(1),
  origin: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('sidebar') }),
    z.object({
      kind: z.literal('slot'),
      side: z.enum(['blue', 'red']),
      index: z.number().int().min(0).max(4),
    }),
  ]),
})

export type DragPayload = z.infer<typeof payloadSchema>

export function setDragPayload(e: DragEvent, payload: DragPayload) {
  e.dataTransfer.setData(MIME, JSON.stringify(payload))
  e.dataTransfer.effectAllowed = 'move'
}

/** Lê o jogador arrastado; `null` se o arrasto não veio deste app. */
export function getDragPayload(e: DragEvent): DragPayload | null {
  const raw = e.dataTransfer.getData(MIME)
  if (!raw) return null
  try {
    const result = payloadSchema.safeParse(JSON.parse(raw))
    return result.success ? result.data : null
  } catch {
    return null
  }
}

/** Disponível durante dragover (quando o conteúdo ainda não pode ser lido). */
export function isPlayerDrag(e: DragEvent): boolean {
  return e.dataTransfer.types.includes(MIME)
}
