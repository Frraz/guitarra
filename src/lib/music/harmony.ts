/**
 * Harmonia: tom (key) e graus dos acordes ("I", "IV", "vi", "♭VII"…).
 * Funções puras e testadas.
 */
import type { ChordQuality } from "@/features/chords/chords"

import { mod12 } from "./scales"

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export type Key = { root: number; minor: boolean }

/** "G" → Sol maior, "F#m" → Fá♯ menor, "Bb" → Si♭ maior. */
export function parseKey(key: string): Key {
  const match = /^([A-G])([#b]?)(m?)$/.exec(key.trim())
  if (!match) throw new Error(`Tom inválido: "${key}"`)
  const [, letter, accidental, minor] = match
  const root = mod12(LETTERS[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0))
  return { root, minor: minor === "m" }
}

/** Grafia preferida de cada tônica (como se escreve o tom). */
const MAJOR_KEY_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]
const MINOR_KEY_NAMES = ["Cm", "C#m", "Dm", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m", "Am", "Bbm", "Bm"]

export function keyName(k: Key): string {
  return (k.minor ? MINOR_KEY_NAMES : MAJOR_KEY_NAMES)[mod12(k.root)]
}

/** O mesmo tom, `delta` semitons acima/abaixo. */
export function transposeKey(key: string, delta: number): string {
  const k = parseKey(key)
  return keyName({ root: mod12(k.root + delta), minor: k.minor })
}

/** Semitons de `from` até `to` (−5…+6, o caminho mais curto). */
export function keyDelta(from: string, to: string): number {
  const d = mod12(parseKey(to).root - parseKey(from).root)
  return d > 6 ? d - 12 : d
}

/**
 * Graus diatônicos relativos à tônica, no tom maior e no menor.
 * Notas fora da escala viram ♭ ou ♯ do grau mais próximo (♭VII, ♭III, ♭VI…).
 */
const MAJOR_DEGREES: Record<number, string> = {
  0: "I",
  1: "♭II",
  2: "II",
  3: "♭III",
  4: "III",
  5: "IV",
  6: "♯IV",
  7: "V",
  8: "♭VI",
  9: "VI",
  10: "♭VII",
  11: "VII",
}
const MINOR_DEGREES: Record<number, string> = {
  0: "I",
  1: "♭II",
  2: "II",
  3: "III",
  4: "♯III",
  5: "IV",
  6: "♯IV",
  7: "V",
  8: "VI",
  9: "♯VI",
  10: "VII",
  11: "♯VII",
}

const MINORISH: ChordQuality[] = ["menor", "m7"]

/**
 * Grau de um acorde no tom: maiúsculas para acordes maiores (e power chords),
 * minúsculas para menores; sufixo da tétrade quando houver ("V7", "ii7", "Imaj7").
 */
export function degreeOf(chord: { root: number; quality: ChordQuality }, key: string): string {
  const k = parseKey(key)
  const interval = mod12(chord.root - k.root)
  const base = (k.minor ? MINOR_DEGREES : MAJOR_DEGREES)[interval]
  const minor = MINORISH.includes(chord.quality)
  const numeral = minor ? base.toLowerCase() : base
  const suffix: Partial<Record<ChordQuality, string>> = {
    "7": "7",
    m7: "7",
    maj7: "maj7",
    sus2: "sus2",
    sus4: "sus4",
    add9: "add9",
  }
  return `${numeral}${suffix[chord.quality] ?? ""}`
}
