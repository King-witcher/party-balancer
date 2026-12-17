import OpenAI from 'openai'
import { zodResponseFormat } from 'openai/helpers/zod'
import z from 'zod'
import { TEAM_SIZE } from './balancing'

/*
 * Extração de times a partir de texto livre com a OpenAI. Fica num módulo
 * próprio para ser carregado sob demanda (`import('./extract-teams')`): o SDK
 * da OpenAI só entra no bundle quando alguém usa o recurso.
 */

const OPENAI_MODEL = 'gpt-4.1-mini'

const teamStructureSchema = z.object({
  canStructure: z.boolean().describe('true se conseguir estruturar os times'),
  errorReason: z.string().nullable().describe('Motivo pelo qual falhou'),
  blueTeam: z
    .array(z.string())
    .nullable()
    .describe('Lista dos 5 nicknames do time 1'),
  redTeam: z
    .array(z.string())
    .nullable()
    .describe('Lista dos 5 nicknames do time 2'),
})

const SYSTEM_PROMPT = `Você é um assistente que extrai composições de times 5v5 (League of Legends) a partir de texto livre.

Devem haver 5 jogadores em cada time.

Extraia os nicknames dos jogadores EXATAMENTE como aparecem no texto - não normalize, traduza, abrevie ou invente nicknames.

Não devem haver nicks repetidos entre os times.

Em caso de erro, explique o motivo`

export type ExtractedTeams = { blue: string[]; red: string[] }

/**
 * Pede à IA os nicknames dos dois times. Devolve `{ error }` quando a IA não
 * conseguiu montar dois times válidos (5 + 5, sem repetidos); lança erro em
 * falhas de comunicação, recusa ou resposta vazia.
 */
export async function extractTeams(
  apiKey: string,
  text: string
): Promise<ExtractedTeams | { error: string }> {
  const client = new OpenAI({
    apiKey: apiKey.trim(),
    dangerouslyAllowBrowser: true,
  })

  const completion = await client.chat.completions.parse({
    model: OPENAI_MODEL,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: text },
    ],
    response_format: zodResponseFormat(teamStructureSchema, 'team_structure'),
  })

  const message = completion.choices[0]?.message
  if (message?.refusal) {
    throw new Error(`Modelo recusou: ${message.refusal}`)
  }

  const parsed = message?.parsed
  if (!parsed) {
    throw new Error('Resposta vazia da OpenAI.')
  }

  if (!parsed.canStructure || !parsed.blueTeam || !parsed.redTeam) {
    return {
      error:
        parsed.errorReason ||
        'Não foi possível estruturar os times a partir do texto.',
    }
  }

  if (
    parsed.blueTeam.length !== TEAM_SIZE ||
    parsed.redTeam.length !== TEAM_SIZE
  ) {
    return {
      error: `A IA retornou ${parsed.blueTeam.length} jogadores no lado azul e ${parsed.redTeam.length} no lado vermelho. São necessários exatamente 5 em cada.`,
    }
  }

  const allNames = [...parsed.blueTeam, ...parsed.redTeam].map((n) =>
    n.trim().toLowerCase()
  )
  if (new Set(allNames).size !== TEAM_SIZE * 2) {
    return {
      error:
        'A IA retornou jogadores duplicados entre os times. Cada nome deve ser único.',
    }
  }

  return { blue: parsed.blueTeam, red: parsed.redTeam }
}
