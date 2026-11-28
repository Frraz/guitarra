/**
 * Converte progressões para outra afinação de prática, mantendo o desenho.
 *
 * Dois modos, sempre com um único deslocamento para a progressão inteira
 * (a harmonia continua a mesma):
 *
 *  - "desenho": trastes idênticos, tudo soa `delta` semitons acima/abaixo.
 *    Vale dentro da mesma família (Padrão → Meio tom abaixo, Drop D → Drop C)
 *    e entre famílias quando nenhum acorde usa a 6ª corda (as cordas 5 a 1 de
 *    um drop são iguais às da família padrão com o mesmo deslocamento).
 *
 *  - "riff": entre famílias, só com power chords. O deslocamento é o da corda
 *    mais grave solta: o power chord da 6ª corda fica na mesma casa (forma de
 *    3 dedos ↔ um dedo só) e os de raiz na 5ª/4ª corda são recalculados,
 *    escolhendo o desenho mais perto da casa original.
 */
import { parseNote } from "@/lib/music/notes"
import { TUNINGS, type PracticeInfo } from "@/features/tuner/tunings"

import { getChord, prettySymbol } from "./catalog"
import type { Chord } from "./chords"
import {
  chordName,
  powerChordDropD,
  powerChordOpenD,
  powerChordRoot5,
  powerChordRoot6,
  symbolOf,
} from "./shapes"

const mod12 = (n: number) => ((n % 12) + 12) % 12
const E2 = parseNote("E2").midi

export type RetuneMode = "original" | "desenho" | "riff"

export type Retuned = {
  mode: RetuneMode
  /** afinação em que os acordes estão */
  tuningId: string
  /** semitons entre o som original e o novo */
  delta: number
  chordOf: (id: string) => Chord
}

export function practiceInfo(tuningId: string): PracticeInfo | undefined {
  return TUNINGS.find((t) => t.id === tuningId)?.practice
}

/** Nota MIDI da 6ª corda solta. */
function lowString(info: PracticeInfo) {
  return E2 + info.shift - (info.family === "drop" ? 2 : 0)
}

/** Primeira corda que soa (onde fica a raiz nos desenhos do app). */
function rootString(chord: Chord) {
  return chord.frets.findIndex((f) => f !== null)
}

/** Mesmo desenho, soando `delta` semitons acima/abaixo, na afinação `tuningId`. */
export function transposeChord(chord: Chord, delta: number, tuningId: string, hint?: string): Chord {
  const root = mod12(chord.root + delta)
  const bass = chord.bass === undefined ? undefined : mod12(chord.bass + delta)
  return {
    ...chord,
    id: `${chord.id}@${tuningId}`,
    root,
    bass,
    tuning: tuningId,
    symbol: symbolOf(root, chord.quality, bass),
    name: chordName(root, chord.quality, bass),
    hint,
  }
}

/** Desenhos de power chord possíveis para a nota `pc` na afinação de prática. */
export function powerChordCandidates(pc: number, info: PracticeInfo, tuningId: string): Chord[] {
  // nota correspondente na afinação de referência da família (Padrão ou Drop D)
  const ref = mod12(pc - info.shift)
  const shapes = [info.family === "drop" ? powerChordDropD(ref) : powerChordRoot6(ref), powerChordRoot5(ref)]
  if (ref === 2) shapes.push(powerChordOpenD())
  return shapes.map((c) => transposeChord(c, info.shift, tuningId))
}

function closestShape(source: Chord, candidates: Chord[]): Chord {
  const string = rootString(source)
  const fret = source.frets[string] ?? 0
  let best = candidates[0]
  let bestScore = Infinity
  for (const c of candidates) {
    const s = rootString(c)
    const score = Math.abs((c.frets[s] ?? 0) - fret) + (s === string ? 0 : 1.5)
    if (score < bestScore) {
      best = c
      bestScore = score
    }
  }
  return best
}

/**
 * Converte os acordes de uma progressão (escrita em `fromTuning`) para `toTuning`.
 * Retorna null quando não dá para manter o desenho e a harmonia ao mesmo tempo.
 */
export function retuneProgression(measures: string[][], fromTuning: string, toTuning: string): Retuned | null {
  if (fromTuning === toTuning) return { mode: "original", tuningId: fromTuning, delta: 0, chordOf: getChord }
  const from = practiceInfo(fromTuning)
  const to = practiceInfo(toTuning)
  if (!from || !to) return null

  const ids = [...new Set(measures.flat())]
  const originals = ids.map(getChord)
  const map = new Map<string, Chord>()
  const usesLowString = originals.some((c) => c.frets[0] !== null)

  let mode: RetuneMode
  let delta: number
  if (from.family === to.family || !usesLowString) {
    mode = "desenho"
    delta = to.shift - from.shift
    originals.forEach((c, i) => {
      const moved = transposeChord(c, delta, toTuning)
      moved.hint = moved.symbol !== c.symbol ? `desenho de ${prettySymbol(c.symbol)}` : undefined
      map.set(ids[i], moved)
    })
  } else if (originals.every((c) => c.quality === "power")) {
    mode = "riff"
    delta = lowString(to) - lowString(from)
    originals.forEach((c, i) => {
      const pc = mod12(c.root + delta)
      const chosen = closestShape(c, powerChordCandidates(pc, to, toTuning))
      chosen.hint = chosen.symbol !== c.symbol ? `no original: ${prettySymbol(c.symbol)}` : undefined
      map.set(ids[i], chosen)
    })
  } else {
    return null
  }

  return {
    mode,
    tuningId: toTuning,
    delta,
    chordOf: (id) => map.get(id) ?? getChord(id),
  }
}

export type ProgressionTuning = {
  retuned: Retuned
  /** a afinação pedida não serve para esta progressão (ficou na original) */
  fellBack: boolean
  /** acorde que impediu a conversão, para explicar o motivo */
  blocker?: Chord
}

/**
 * Afinação efetiva de uma progressão conforme a preferência global
 * ("original" ou o id de uma afinação de prática).
 */
export function progressionInTuning(
  progression: { measures: string[][]; tuning: string },
  preference: string
): ProgressionTuning {
  const original = retuneProgression(progression.measures, progression.tuning, progression.tuning)!
  if (preference === "original" || preference === progression.tuning) return { retuned: original, fellBack: false }
  const retuned = retuneProgression(progression.measures, progression.tuning, preference)
  if (retuned) return { retuned, fellBack: false }
  const blocker = progression.measures
    .flat()
    .map(getChord)
    .find((c) => c.frets[0] !== null && c.quality !== "power")
  return { retuned: original, fellBack: true, blocker }
}
