/**
 * Geradores de sequências para os exercícios de solo: escalas subindo e
 * descendo, sequências (em 3, em 4, terças, grupos de 6), rajadas, cromático,
 * aranha e outros. Funções puras sobre listas de posições.
 */
import type { Pos } from "./fretboard"
import type { LeadNote, LeadStep, Technique } from "./model"

/** Sobe e desce sem repetir as pontas: 1 2 3 4 3 2 (e volta ao 1 no loop). */
export function upDown(list: Pos[]): Pos[] {
  if (list.length < 2) return list
  return [...list, ...list.slice(1, -1).reverse()]
}

/** Grupos de `size` notas, cada um começando `step` notas adiante: em 3 = (1 2 3)(2 3 4)… */
export function groups(list: Pos[], size: number, step = 1): Pos[] {
  const out: Pos[] = []
  for (let i = 0; i + size <= list.length; i += step) out.push(...list.slice(i, i + size))
  return out
}

/** Sequência subindo em grupos e depois descendo em grupos (o loop fecha certinho). */
export function groupsUpDown(list: Pos[], size: number): Pos[] {
  return [...groups(list, size), ...groups([...list].reverse(), size)]
}

/** Terças: 1 3, 2 4, 3 5… subindo e descendo. */
export function thirds(list: Pos[]): Pos[] {
  const up: Pos[] = []
  for (let i = 0; i + 2 < list.length; i++) up.push(list[i], list[i + 2])
  const rev = [...list].reverse()
  const down: Pos[] = []
  for (let i = 0; i + 2 < rev.length; i++) down.push(rev[i], rev[i + 2])
  return [...up, ...down]
}

/**
 * Rajada: `notes` notas rápidas seguidas de pausa até completar `total` passos.
 * Repete `times` vezes, cada uma com o próximo pedaço da lista.
 */
export function bursts(list: Pos[], notes: number, total: number, times: number): LeadStep[] {
  const out: LeadStep[] = []
  for (let t = 0; t < times; t++) {
    const start = (t * notes) % Math.max(1, list.length - notes + 1)
    const chunk = list.slice(start, start + notes)
    out.push(...chunk, ...Array.from({ length: total - chunk.length }, () => null))
  }
  return out
}

/**
 * Cromático com os 4 dedos: em cada corda, as casas `fret`, +1, +2, +3
 * (na ordem dos dedos de `fingers`), da 6ª à 1ª corda e de volta.
 * `climb` sobe uma casa a cada corda (a escada).
 */
export function chromatic(fret: number, fingers = [1, 2, 3, 4], { strings = [0, 1, 2, 3, 4, 5], back = true, climb = 0 } = {}): Pos[] {
  const out: Pos[] = []
  strings.forEach((string, i) => {
    for (const f of fingers) out.push({ string, fret: fret + f - 1 + i * climb })
  })
  if (back) {
    ;[...strings].reverse().forEach((string, i) => {
      const k = strings.length - 1 - i
      for (const f of [...fingers].reverse()) out.push({ string, fret: fret + f - 1 + k * climb })
    })
  }
  return out
}

/**
 * Aranha em duas cordas vizinhas: os dedos alternam de corda
 * (1 na corda grave, 2 na aguda, 3 na grave, 4 na aguda…), subindo e descendo as cordas.
 */
export function spider(fret: number, order: [number, number, number, number]): Pos[] {
  const out: Pos[] = []
  for (let s = 0; s < 5; s++) {
    order.forEach((finger, i) => out.push({ string: s + (i % 2), fret: fret + finger - 1 }))
  }
  return out
}

/** Repete uma célula até ter `total` passos. */
export function fill(cell: LeadStep[], total: number): LeadStep[] {
  return Array.from({ length: total }, (_, i) => cell[i % cell.length])
}

/** Atalho para escrever notas: n(corda, casa, técnica?) — corda 6…1 como o guitarrista fala. */
export function n(stringNumber: number, fret: number, tech?: Technique): LeadNote {
  return tech ? { string: 6 - stringNumber, fret, tech } : { string: 6 - stringNumber, fret }
}

/** Pausa. */
export const r: LeadStep = null
