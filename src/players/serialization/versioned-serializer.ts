import type { Player } from '@/players/player'
import { randomPlayerId, uniquePlayerId } from '@/players/player-id'
import type { ISerializer } from './i-serializer'
import z from 'zod'

/*
 * Formatos já gravados no localStorage e em arquivos exportados. Os antigos
 * continuam sendo lidos; a gravação sempre usa o mais recente (v5).
 */

const v1Schema = z
  .record(
    z.string(),
    z.object({ name: z.string(), k: z.number(), score: z.number() })
  )
  .refine((record) => {
    return Object.entries(record).every(([key, value]) => key === value.name)
  }, 'Player names must be equal to their keys')

const v2Schema = z.object({
  v: z.literal(2),
  d: z.array(
    z.tuple([
      z.string(), // Nome
      z.number(), // Score
      z.number(), // K
    ])
  ),
})

const v3Schema = z.object({
  v: z.literal(3),
  d: z.array(
    z.tuple([
      z.string(), // Nome
      z.number(), // Score
      z.number(), // K
      z.number(), // Dia (desde EPOCH)
    ])
  ),
})

const v4Schema = z.object({
  v: z.literal(4),
  d: z.array(
    z.tuple([
      z.string(), // Id
      z.string(), // Nome
      z.number(), // Power
      z.number(), // K
      z.number(), // Dia (desde EPOCH)
    ])
  ),
})

const v5Schema = z.object({
  v: z.literal(5),
  d: z.array(
    z.tuple([
      z.string(), // Id
      z.string(), // Nome
      z.number(), // Power
      z.number(), // K
      z.number(), // Dia da última atividade (desde EPOCH)
      z
        .number()
        .nullable(), // Dia do cadastro (desde EPOCH)
    ])
  ),
})

type SerializedV5 = z.infer<typeof v5Schema>

// Datas são gravadas como número de dias desde 01/03/2026. A conta é feita em
// UTC sobre o dia do calendário local, para o horário de verão (dias de 23h ou
// 25h) não deslocar a data em um dia.
const EPOCH_UTC = Date.UTC(2026, 2, 1)
const ONE_DAY = 24 * 60 * 60 * 1000

function roundTo2(value: number): number {
  return Math.round(value * 100) / 100
}

export class VersionedSerializer implements ISerializer<Player[]> {
  private readonly decoree: ISerializer<unknown>
  private readonly generateId: () => string

  /**
   * @param generateId cria ids para dados de versões anteriores à v4, que
   * ainda não tinham id.
   */
  constructor(
    decoree: ISerializer<unknown>,
    generateId: () => string = randomPlayerId
  ) {
    this.decoree = decoree
    this.generateId = generateId
  }

  deserialize(serializedData: string): Player[] {
    const parsed = this.decoree.deserialize(serializedData)

    const v5 = v5Schema.safeParse(parsed)
    if (v5.success) {
      return v5.data.d.map(([id, name, power, kFactor, day, createdDay]) => ({
        id,
        name,
        rating: { power, kFactor },
        date: this.toDate(day),
        createdAt: createdDay === null ? null : this.toDate(createdDay),
      }))
    }

    const v4 = v4Schema.safeParse(parsed)
    if (v4.success) {
      return v4.data.d.map(([id, name, power, kFactor, day]) => ({
        id,
        name,
        rating: { power, kFactor },
        date: this.toDate(day),
        createdAt: null,
      }))
    }

    // Formatos sem id: cada jogador ganha um, sem repetir dentro do arquivo
    const taken = new Set<string>()
    const legacy = (
      name: string,
      power: number,
      kFactor: number,
      date: Date
    ): Player => {
      const id = uniquePlayerId((id) => taken.has(id), this.generateId)
      taken.add(id)
      return { id, name, rating: { power, kFactor }, date, createdAt: null }
    }

    const v3 = v3Schema.safeParse(parsed)
    if (v3.success) {
      return v3.data.d.map(([name, power, kFactor, day]) =>
        legacy(name, power, kFactor, this.toDate(day))
      )
    }

    const v2 = v2Schema.safeParse(parsed)
    if (v2.success) {
      return v2.data.d.map(([name, power, kFactor]) =>
        legacy(name, power, kFactor, new Date())
      )
    }

    const v1 = v1Schema.safeParse(parsed)
    if (v1.success) {
      return Object.values(v1.data).map((p) =>
        legacy(p.name, p.score, p.k, new Date())
      )
    }

    throw new Error('No version matches serialized data')
  }

  serialize(data: Player[]): string {
    const toSerialize: SerializedV5 = {
      v: 5,
      d: data.map((p): SerializedV5['d'][number] => [
        p.id,
        p.name,
        // Duas casas decimais: arredondar para inteiro a cada gravação fazia o
        // K travar em ~44 (o decaimento fica < 0,5 e é desfeito no arredondamento).
        roundTo2(p.rating.power),
        roundTo2(p.rating.kFactor),
        this.toDay(p.date),
        p.createdAt === null ? null : this.toDay(p.createdAt),
      ]),
    }

    return this.decoree.serialize(toSerialize)
  }

  /** Meia-noite local do dia `day`. */
  private toDate(day: number): Date {
    const utc = new Date(EPOCH_UTC + day * ONE_DAY)
    return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate())
  }

  private toDay(date: Date): number {
    const utc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
    return Math.round((utc - EPOCH_UTC) / ONE_DAY)
  }
}
