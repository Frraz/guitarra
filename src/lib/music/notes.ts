/**
 * Utilitários de teoria musical: conversão entre nomes de nota, MIDI,
 * frequência e cents (sistema temperado, com A4 configurável).
 */

export const DEFAULT_A4 = 440

const SHARP_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const

const LETTER_TO_SEMITONE: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

const PT_LETTER: Record<string, string> = {
  C: "Dó",
  D: "Ré",
  E: "Mi",
  F: "Fá",
  G: "Sol",
  A: "Lá",
  B: "Si",
}

export type ParsedNote = {
  /** nome como foi escrito, sem oitava. Ex.: "Eb", "F#", "A" */
  name: string
  octave: number
  midi: number
}

const NOTE_RE = /^([A-Ga-g])([#b]?)(-?\d)$/

/** Converte "E2", "Eb4", "F#3" em número MIDI. */
export function parseNote(note: string): ParsedNote {
  const match = NOTE_RE.exec(note.trim())
  if (!match) throw new Error(`Nota inválida: "${note}"`)
  const [, rawLetter, accidental, octaveStr] = match
  const letter = rawLetter.toUpperCase()
  const octave = Number(octaveStr)
  const offset = accidental === "#" ? 1 : accidental === "b" ? -1 : 0
  const midi = (octave + 1) * 12 + LETTER_TO_SEMITONE[letter] + offset
  return { name: `${letter}${accidental}`, octave, midi }
}

export function midiToFrequency(midi: number, a4 = DEFAULT_A4): number {
  return a4 * 2 ** ((midi - 69) / 12)
}

export function frequencyToMidi(frequency: number, a4 = DEFAULT_A4): number {
  return 69 + 12 * Math.log2(frequency / a4)
}

export function noteToFrequency(note: string, a4 = DEFAULT_A4): number {
  return midiToFrequency(parseNote(note).midi, a4)
}

/** Desvio em cents de `frequency` em relação a `target` (positivo = mais agudo). */
export function centsOff(frequency: number, target: number): number {
  return 1200 * Math.log2(frequency / target)
}

export function midiToName(midi: number): { name: string; octave: number } {
  const rounded = Math.round(midi)
  return {
    name: SHARP_NAMES[((rounded % 12) + 12) % 12],
    octave: Math.floor(rounded / 12) - 1,
  }
}

export type NearestNote = {
  midi: number
  name: string
  octave: number
  /** frequência exata da nota mais próxima */
  frequency: number
  /** desvio em cents da frequência medida até a nota mais próxima */
  cents: number
}

/** Nota cromática mais próxima de uma frequência (modo cromático do afinador). */
export function nearestNote(frequency: number, a4 = DEFAULT_A4): NearestNote {
  const midi = Math.round(frequencyToMidi(frequency, a4))
  const target = midiToFrequency(midi, a4)
  const { name, octave } = midiToName(midi)
  return { midi, name, octave, frequency: target, cents: centsOff(frequency, target) }
}

/** "Eb" → "Mi♭", "F#" → "Fá♯", "A" → "Lá" */
export function portugueseName(name: string): string {
  const letter = name[0].toUpperCase()
  const accidental = name.slice(1)
  const symbol = accidental === "#" ? "♯" : accidental === "b" ? "♭" : ""
  return `${PT_LETTER[letter] ?? letter}${symbol}`
}

/** "Eb" → "E♭", "F#" → "F♯" (tipografia correta para exibir). */
export function prettyName(name: string): string {
  return name.replace(/#/g, "♯").replace(/(?<=(?:^|\/)[A-G])b/g, "♭")
}
