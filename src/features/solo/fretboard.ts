/**
 * O braço da guitarra (afinação padrão): notas de cada casa e os desenhos das
 * escalas. Cordas indexadas de 0 = 6ª (Mi grave) a 5 = 1ª (Mi agudo), como nos
 * acordes do app. Funções puras e testadas.
 */
import { mod12, SCALES, scalePitchClasses, type ScaleType } from "@/lib/music/scales"

/** MIDI das cordas soltas na afinação padrão: E2 A2 D3 G3 B3 E4. */
export const OPEN_MIDI = [40, 45, 50, 55, 59, 64] as const

/** Maior casa usada nos exercícios. */
export const MAX_FRET = 22

export type Pos = { string: number; fret: number }

export const midiAt = (p: Pos) => OPEN_MIDI[p.string] + p.fret
export const pcAt = (p: Pos) => mod12(midiAt(p))

/** Número da corda como o guitarrista fala (0 → 6ª). */
export const stringNumber = (string: number) => 6 - string

/** Todas as casas da escala dentro de uma janela de casas. */
export function scaleOnNeck(type: ScaleType, root: number, from = 0, to = 15): Pos[] {
  const pcs = scalePitchClasses(type, root)
  const out: Pos[] = []
  for (let string = 0; string < 6; string++) {
    for (let fret = from; fret <= to; fret++) if (pcs.includes(pcAt({ string, fret }))) out.push({ string, fret })
  }
  return out
}

/** Casa da tônica na 6ª corda (0 a 11). */
export const rootFret6 = (root: number) => mod12(root - 4)

/**
 * Desenho de escala com N notas por corda, subindo em altura da 6ª à 1ª corda.
 * `shape` (1…) escolhe em que grau da escala o desenho começa na 6ª corda:
 * a pentatônica tem 5 desenhos (2 notas por corda) e as escalas de 7 notas
 * têm 7 desenhos de "3 notas por corda". O resultado já sai em ordem de altura.
 */
export function shapePositions(type: ScaleType, root: number, shape = 1, notesPerString = 2): Pos[] {
  const intervals = SCALES[type].intervals
  const n = intervals.length
  // a nota de partida na 6ª corda: grau (shape − 1) acima da tônica
  const startDegree = (shape - 1) % n
  let fret = rootFret6(root) + intervals[startDegree]
  if (fret > 12) fret -= 12
  let midi = OPEN_MIDI[0] + fret
  // sequência de notas da escala a partir daí, em altura
  const notes: number[] = [midi]
  let degree = startDegree
  while (notes.length < 6 * notesPerString) {
    const nextDegree = (degree + 1) % n
    const step = mod12(intervals[nextDegree] - intervals[degree]) || 12
    midi += step
    notes.push(midi)
    degree = nextDegree
  }
  let out = notes.map((m, i) => {
    const string = Math.floor(i / notesPerString)
    return { string, fret: m - OPEN_MIDI[string] }
  })
  if (out.some((p) => p.fret < 0)) out = out.map((p) => ({ ...p, fret: p.fret + 12 }))
  return out
}

/** Pentatônica (maior ou menor): desenho 1 a 5, 2 notas por corda. */
export function pentatonicShape(type: "pentatonica-menor" | "pentatonica-maior", root: number, shape: number) {
  return shapePositions(type, root, shape, 2)
}

/** Janela de casas ocupada pelas posições. */
export function fretSpan(positions: Pos[]): [number, number] {
  const frets = positions.map((p) => p.fret)
  return [Math.min(...frets), Math.max(...frets)]
}

/**
 * Notas de uma escala (ou arpejo) que cabem na janela de outro desenho, em
 * ordem de altura e sem repetir a mesma nota em duas cordas (fica a da corda
 * mais grave). Usado na escala blues e nos arpejos.
 */
export function positionsInWindow(type: ScaleType, root: number, window: [number, number]): Pos[] {
  const [from, to] = window
  const all = scaleOnNeck(type, root, Math.max(0, from - 1), to + 1)
  const byMidi = new Map<number, Pos>()
  for (const p of all) {
    const m = midiAt(p)
    const prev = byMidi.get(m)
    // prefere a posição dentro da janela, e depois a corda mais aguda (mão parada)
    const inside = (q: Pos) => q.fret >= from && q.fret <= to
    if (!prev || (inside(p) && !inside(prev)) || (inside(p) === inside(prev) && p.string > prev.string)) byMidi.set(m, p)
  }
  return [...byMidi.entries()].sort((a, b) => a[0] - b[0]).map(([, p]) => p)
}

/** Escala blues no desenho 1 da pentatônica menor (com a blue note ♭5). */
export function bluesShape(root: number, shape = 1): Pos[] {
  const box = pentatonicShape("pentatonica-menor", root, shape)
  return positionsInWindow("blues", root, fretSpan(box))
}

/** Desloca todas as casas; se sair do braço, tenta uma oitava acima/abaixo. */
export function shiftPositions<T extends Pos>(positions: T[], delta: number): T[] {
  for (const d of [delta, delta - 12, delta + 12]) {
    const moved = positions.map((p) => ({ ...p, fret: p.fret + d }))
    if (moved.every((p) => p.fret >= 0 && p.fret <= MAX_FRET)) return moved
  }
  return positions
}

/**
 * Melhor deslocamento (em casas) para levar um exercício da tônica `from` para
 * `to`, mantendo as casas no braço e o mais perto da posição original.
 */
export function keyShift(positions: Pos[], from: number, to: number): number {
  const d = mod12(to - from)
  const options = [d, d - 12]
  const valid = options.filter((o) => positions.every((p) => p.fret + o >= 0 && p.fret + o <= MAX_FRET))
  if (valid.length === 0) return d
  return valid.sort((a, b) => Math.abs(a) - Math.abs(b))[0]
}
