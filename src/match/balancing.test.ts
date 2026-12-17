import { describe, expect, it } from 'vitest'
import {
  disparity,
  emptyTeams,
  firstEmptySlot,
  hardBalance,
  isFull,
  playersInTeams,
  pruneTeams,
  type RandomFn,
  type ScoreOf,
  type Side,
  setSlot,
  shuffled,
  shuffleTeams,
  softBalance,
  swapSlots,
  type Team,
  type Teams,
} from './balancing'

/** Gerador pseudoaleatório determinístico (mulberry32). */
function seeded(seed: number): RandomFn {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const IDS = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9']

function fullTeams(ids: string[] = IDS): Teams {
  return {
    blue: ids.slice(0, 5) as Team,
    red: ids.slice(5, 10) as Team,
  }
}

function scoresFrom(values: number[], ids: string[] = IDS): ScoreOf {
  const map = new Map(ids.map((id, i) => [id, values[i]]))
  return (id) => map.get(id) ?? 0
}

/** Menor diferença possível entre todas as divisões de 10 jogadores em 5 x 5. */
function bruteForceMinDisparity(ids: string[], scoreOf: ScoreOf): number {
  const total = ids.reduce((sum, id) => sum + scoreOf(id), 0)
  let best = Number.POSITIVE_INFINITY
  for (let mask = 0; mask < 1 << ids.length; mask++) {
    let count = 0
    let sum = 0
    ids.forEach((id, i) => {
      if (mask & (1 << i)) {
        count++
        sum += scoreOf(id)
      }
    })
    if (count === 5) best = Math.min(best, Math.abs(total - 2 * sum))
  }
  return best
}

function sorted(ids: (string | null)[]): (string | null)[] {
  return [...ids].sort()
}

describe('setSlot', () => {
  it('coloca o jogador no slot sem mutar a entrada', () => {
    const teams = emptyTeams()
    const next = setSlot(teams, { side: 'red', index: 2 }, 'a')
    expect(next.red).toEqual([null, null, 'a', null, null])
    expect(teams).toEqual(emptyTeams())
  })

  it('tira o jogador do slot anterior: nunca fica em dois slots', () => {
    let teams = setSlot(emptyTeams(), { side: 'blue', index: 0 }, 'a')
    teams = setSlot(teams, { side: 'red', index: 3 }, 'a')
    expect(teams.blue).toEqual([null, null, null, null, null])
    expect(teams.red).toEqual([null, null, null, 'a', null])

    teams = setSlot(teams, { side: 'red', index: 1 }, 'a')
    expect(playersInTeams(teams)).toEqual(['a'])
    expect(teams.red[1]).toBe('a')
  })

  it('substitui quem estava no slot', () => {
    let teams = setSlot(emptyTeams(), { side: 'blue', index: 0 }, 'a')
    teams = setSlot(teams, { side: 'blue', index: 0 }, 'b')
    expect(playersInTeams(teams)).toEqual(['b'])
  })

  it('com null esvazia apenas o slot indicado', () => {
    let teams = setSlot(emptyTeams(), { side: 'blue', index: 0 }, 'a')
    teams = setSlot(teams, { side: 'blue', index: 1 }, 'b')
    teams = setSlot(teams, { side: 'blue', index: 0 }, null)
    expect(teams.blue).toEqual([null, 'b', null, null, null])
  })
})

describe('swapSlots', () => {
  it('troca jogadores entre times sem mutar a entrada', () => {
    const teams = fullTeams()
    const next = swapSlots(
      teams,
      { side: 'blue', index: 1 },
      { side: 'red', index: 4 }
    )
    expect(next.blue).toEqual(['p0', 'p9', 'p2', 'p3', 'p4'])
    expect(next.red).toEqual(['p5', 'p6', 'p7', 'p8', 'p1'])
    expect(teams).toEqual(fullTeams())
  })

  it('troca dentro do mesmo time', () => {
    const next = swapSlots(
      fullTeams(),
      { side: 'red', index: 0 },
      { side: 'red', index: 2 }
    )
    expect(next.red).toEqual(['p7', 'p6', 'p5', 'p8', 'p9'])
  })

  it('troca com um slot vazio move o jogador', () => {
    const teams = setSlot(emptyTeams(), { side: 'blue', index: 0 }, 'a')
    const next = swapSlots(
      teams,
      { side: 'blue', index: 0 },
      { side: 'red', index: 0 }
    )
    expect(next.blue[0]).toBeNull()
    expect(next.red[0]).toBe('a')
  })
})

describe('pruneTeams', () => {
  it('devolve o mesmo objeto quando nada muda', () => {
    const teams = fullTeams()
    expect(pruneTeams(teams, () => true)).toBe(teams)
  })

  it('esvazia os slots de quem não existe mais', () => {
    const teams = fullTeams()
    const next = pruneTeams(teams, (id) => id !== 'p1' && id !== 'p3')
    expect(next).not.toBe(teams)
    expect(next.blue).toEqual(['p0', null, 'p2', null, 'p4'])
    // O time que não mudou mantém a referência
    expect(next.red).toBe(teams.red)
    expect(teams).toEqual(fullTeams())
  })
})

describe('disparity', () => {
  it('é a diferença absoluta das somas, com slots vazios valendo 0', () => {
    const scoreOf = scoresFrom([10, 20, 30, 40, 50, 1, 2, 3, 4, 5])
    const { blue, red } = fullTeams()
    expect(disparity(blue, red, scoreOf)).toBe(135)
    expect(disparity(red, blue, scoreOf)).toBe(135)

    const partial: Team = ['p0', null, null, null, null]
    expect(disparity(partial, [null, null, null, null, null], scoreOf)).toBe(10)
  })
})

describe('shuffled', () => {
  it('não muta a entrada e devolve uma permutação', () => {
    const items = [1, 2, 3, 4, 5]
    const result = shuffled(items, seeded(1))
    expect(items).toEqual([1, 2, 3, 4, 5])
    expect([...result].sort()).toEqual([1, 2, 3, 4, 5])
  })

  it('é determinístico com a mesma fonte de aleatoriedade', () => {
    expect(shuffled(IDS, seeded(42))).toEqual(shuffled(IDS, seeded(42)))
  })

  it('segue o Fisher-Yates', () => {
    // random ~1 sempre sorteia o próprio índice: nada muda
    expect(shuffled(['a', 'b', 'c'], () => 0.999)).toEqual(['a', 'b', 'c'])
    // random 0 sempre troca com o primeiro: [c,b,a] e depois [b,c,a]
    expect(shuffled(['a', 'b', 'c'], () => 0)).toEqual(['b', 'c', 'a'])
  })
})

describe('shuffleTeams', () => {
  it('mantém os mesmos jogadores, os 5 primeiros no azul', () => {
    const next = shuffleTeams(fullTeams(), seeded(7))
    expect(isFull(next)).toBe(true)
    expect(sorted(playersInTeams(next))).toEqual(IDS)
  })

  it('com poucos jogadores preenche o azul primeiro', () => {
    let teams = setSlot(emptyTeams(), { side: 'blue', index: 3 }, 'a')
    teams = setSlot(teams, { side: 'red', index: 1 }, 'b')
    teams = setSlot(teams, { side: 'red', index: 4 }, 'c')
    const next = shuffleTeams(teams, () => 0.999)
    expect(next.blue).toEqual(['a', 'b', 'c', null, null])
    expect(next.red).toEqual([null, null, null, null, null])
  })
})

describe('hardBalance', () => {
  it('devolve os times como estão se não estiverem completos', () => {
    const teams = setSlot(fullTeams(), { side: 'red', index: 0 }, null)
    expect(hardBalance(teams, scoresFrom(IDS.map(() => 1)), seeded(1))).toBe(
      teams
    )
  })

  it('encontra uma divisão perfeita quando ela existe', () => {
    // Soma 56; {11, 9, 5, 2, 1} = 28 = {3, 4, 6, 7, 8}
    const scoreOf = scoresFrom([1, 2, 3, 4, 5, 6, 7, 8, 9, 11])
    const next = hardBalance(fullTeams(), scoreOf, seeded(3))
    expect(disparity(next.blue, next.red, scoreOf)).toBe(0)
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    'acha a menor diferença possível (força bruta, semente %i)',
    (seed) => {
      const random = seeded(seed)
      const values = IDS.map(() => 1200 + Math.round(random() * 800))
      const scoreOf = scoresFrom(values)
      const next = hardBalance(fullTeams(), scoreOf, random)

      expect(isFull(next)).toBe(true)
      expect(sorted(playersInTeams(next))).toEqual(IDS)
      expect(disparity(next.blue, next.red, scoreOf)).toBe(
        bruteForceMinDisparity(IDS, scoreOf)
      )
    }
  )

  it('o lado de cada time depende do sorteio', () => {
    // Potências de 2: a divisão ótima é única ({512,1,2,4,8} x o resto)
    const scoreOf = scoresFrom([1, 2, 4, 8, 16, 32, 64, 128, 256, 512])
    // O embaralhamento consome 9 números; o 10º sorteia os lados
    const randomEndingWith = (last: number): RandomFn => {
      let calls = 0
      return () => (++calls <= 9 ? 0 : last)
    }

    const first = hardBalance(fullTeams(), scoreOf, randomEndingWith(0))
    const second = hardBalance(fullTeams(), scoreOf, randomEndingWith(0.9))

    expect(sorted(first.blue)).toEqual(sorted(second.red))
    expect(sorted(first.red)).toEqual(sorted(second.blue))
    const withBest = [first, second].map((t) =>
      (['blue', 'red'] as Side[]).find((side) => t[side].includes('p9'))
    )
    expect(new Set(withBest)).toEqual(new Set(['blue', 'red']))
    expect(sorted(first.blue.includes('p9') ? first.blue : first.red)).toEqual(
      sorted(['p0', 'p1', 'p2', 'p3', 'p9'])
    )
  })
})

describe('softBalance', () => {
  /** Todas as opções que softBalance pode escolher, dado o sorteio do Top. */
  function options(teams: Teams, swapTop: boolean): Teams[] {
    const result: Teams[] = []
    for (let mask = 0; mask < 16; mask++) {
      const swap = [swapTop, ...[0, 1, 2, 3].map((b) => (mask >> b) & 1)]
      result.push({
        blue: teams.blue.map((id, l) => (swap[l] ? teams.red[l] : id)) as Team,
        red: teams.red.map((id, l) => (swap[l] ? teams.blue[l] : id)) as Team,
      })
    }
    return result
  }

  it('só troca jogadores da mesma lane', () => {
    const teams = fullTeams()
    const scoreOf = scoresFrom([
      1900, 1800, 1700, 1600, 1500, 1400, 1300, 1200, 1100, 1000,
    ])
    for (const seed of [1, 2, 3, 4]) {
      const next = softBalance(teams, scoreOf, seeded(seed))
      for (let lane = 0; lane < 5; lane++) {
        expect(sorted([next.blue[lane], next.red[lane]])).toEqual(
          sorted([teams.blue[lane], teams.red[lane]])
        )
      }
    }
  })

  it('o Top é trocado ou não conforme o sorteio', () => {
    const teams = fullTeams()
    const scoreOf = scoresFrom(IDS.map(() => 1500))
    expect(softBalance(teams, scoreOf, () => 0).blue[0]).toBe('p5')
    expect(softBalance(teams, scoreOf, () => 0.9).blue[0]).toBe('p0')
  })

  it.each([
    [0, true],
    [0.9, false],
  ])(
    'escolhe a menor diferença entre as opções (random %f)',
    (value, swapTop) => {
      const teams = fullTeams()
      const random = seeded(11)
      const scoreOf = scoresFrom(
        IDS.map(() => 1000 + Math.round(random() * 1000))
      )
      const next = softBalance(teams, scoreOf, () => value)

      expect(next.blue[0]).toBe(swapTop ? 'p5' : 'p0')
      const min = Math.min(
        ...options(teams, swapTop).map((t) => disparity(t.blue, t.red, scoreOf))
      )
      expect(disparity(next.blue, next.red, scoreOf)).toBe(min)
    }
  )

  it('equilibra um caso construído à mão', () => {
    // Diferenças por lane (azul - vermelho): 0, 100, 100, 50, 50
    const scoreOf = scoresFrom([
      1500, 1600, 1600, 1550, 1550, 1500, 1500, 1500, 1500, 1500,
    ])
    const next = softBalance(fullTeams(), scoreOf, () => 0.9)
    expect(disparity(next.blue, next.red, scoreOf)).toBe(0)
  })
})

describe('firstEmptySlot', () => {
  it('preenche o azul antes do vermelho, na ordem das lanes', () => {
    expect(firstEmptySlot(emptyTeams())).toEqual({ side: 'blue', index: 0 })

    const teams = fullTeams()
    teams.red[1] = null
    expect(firstEmptySlot(teams)).toEqual({ side: 'red', index: 1 })
    teams.blue[3] = null
    expect(firstEmptySlot(teams)).toEqual({ side: 'blue', index: 3 })
  })

  it('devolve null com os times completos', () => {
    expect(firstEmptySlot(fullTeams())).toBeNull()
  })
})
