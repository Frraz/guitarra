/**
 * Modelo de acorde + os 8 acordes básicos transcritos da página 1 do PDF
 * "12 Progressões Harmônicas para Acordes Básicos".
 *
 * Arrays sempre na ordem das cordas da 6ª (mais grave) para a 1ª (mais aguda).
 *  - frets:   null = não tocar (x), 0 = corda solta, n = casa
 *  - fingers: dedo da mão esquerda em cada corda (1 indicador … 4 mínimo)
 *
 * Também os acordes abertos "de repertório" (com sétima, suspensos, inversões)
 * em OPEN_CHORDS. Os demais (power chords, Drop D, pestanas) são gerados em
 * `shapes.ts` e reunidos em `catalog.ts`.
 */
import { midiToFrequency, parseNote } from "@/lib/music/notes"
import { getTuning } from "@/features/tuner/tunings"

export type Six<T> = [T, T, T, T, T, T]

export type ChordTuning = "padrao" | "drop-d"

/** Tipo musical: power chord (raiz + quinta), maior, menor, com sétima, suspenso… */
export type ChordQuality = "power" | "maior" | "menor" | "7" | "m7" | "maj7" | "sus2" | "sus4" | "add9"

/** Intervalos (em semitons a partir da raiz) de cada tipo de acorde. */
export const QUALITY_FORMULA: Record<ChordQuality, number[]> = {
  power: [0, 7],
  maior: [0, 4, 7],
  menor: [0, 3, 7],
  "7": [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  add9: [0, 2, 4, 7],
}

/** Família do formato, para agrupar no dicionário e no seletor. */
export type ChordFamily = "pdf" | "aberto" | "power" | "drop-d" | "pestana"

export type Barre = {
  fret: number
  finger: number
  /** primeira e última corda cobertas (índices 0 = 6ª … 5 = 1ª) */
  from: number
  to: number
}

export type Chord = {
  id: string
  /** como aparece na cifra, em ASCII (ex.: "Bb5", "F#m") */
  symbol: string
  /** nome falado em português */
  name: string
  quality: ChordQuality
  family: ChordFamily
  /** classe da nota raiz, 0 = C … 11 = B */
  root: number
  /** nota do baixo quando não é a raiz (inversões, ex.: D/F♯) */
  bass?: number
  /**
   * afinação em que o desenho está: "padrao"/"drop-d" nos acordes do catálogo,
   * ou qualquer afinação de prática nos acordes convertidos (ver retune.ts)
   */
  tuning: string
  frets: Six<number | null>
  fingers: Six<number | null>
  barre?: Barre
  /** onde o acorde fica no braço (ex.: "Raiz na 6ª corda, casa 3") */
  position?: string
  /** observação curta exibida no cartão (ex.: "desenho de E5") */
  hint?: string
}

export type ChordId = string

const pdf = (
  id: string,
  name: string,
  quality: "maior" | "menor",
  root: number,
  frets: Six<number | null>,
  fingers: Six<number | null>
): Chord => ({ id, symbol: id, name, quality, family: "pdf", root, tuning: "padrao", frets, fingers, position: "Acorde aberto" })

export const CHORDS: Record<string, Chord> = {
  C: pdf("C", "Dó maior", "maior", 0, [null, 3, 2, 0, 1, 0], [null, 3, 2, null, 1, null]),
  D: pdf("D", "Ré maior", "maior", 2, [null, null, 0, 2, 3, 2], [null, null, null, 1, 3, 2]),
  E: pdf("E", "Mi maior", "maior", 4, [0, 2, 2, 1, 0, 0], [null, 2, 3, 1, null, null]),
  G: pdf("G", "Sol maior", "maior", 7, [3, 2, 0, 0, 3, 3], [2, 1, null, null, 3, 4]),
  A: pdf("A", "Lá maior", "maior", 9, [null, 0, 2, 2, 2, 0], [null, null, 1, 2, 3, null]),
  Dm: pdf("Dm", "Ré menor", "menor", 2, [null, null, 0, 2, 3, 1], [null, null, null, 2, 3, 1]),
  Em: pdf("Em", "Mi menor", "menor", 4, [0, 2, 2, 0, 0, 0], [null, 1, 2, null, null, null]),
  Am: pdf("Am", "Lá menor", "menor", 9, [null, 0, 2, 2, 1, 0], [null, null, 2, 3, 1, null]),
}

const open = (
  id: string,
  name: string,
  quality: ChordQuality,
  root: number,
  frets: Six<number | null>,
  fingers: Six<number | null>,
  extra: Partial<Chord> = {}
): Chord => ({
  id,
  symbol: id,
  name,
  quality,
  family: "aberto",
  root,
  tuning: "padrao",
  frets,
  fingers,
  position: extra.bass !== undefined ? "Acorde aberto com outro baixo" : "Acorde aberto",
  ...extra,
})

const x = null

/** Acordes abertos além dos 8 do PDF: sétimas, suspensos, add9, F e inversões. */
export const OPEN_CHORDS: Chord[] = [
  // com sétima (dominante)
  open("E7", "Mi com sétima", "7", 4, [0, 2, 0, 1, 0, 0], [x, 2, x, 1, x, x]),
  open("A7", "Lá com sétima", "7", 9, [x, 0, 2, 0, 2, 0], [x, x, 2, x, 3, x]),
  open("D7", "Ré com sétima", "7", 2, [x, x, 0, 2, 1, 2], [x, x, x, 2, 1, 3]),
  open("G7", "Sol com sétima", "7", 7, [3, 2, 0, 0, 0, 1], [3, 2, x, x, x, 1]),
  open("B7", "Si com sétima", "7", 11, [x, 2, 1, 2, 0, 2], [x, 2, 1, 3, x, 4]),
  open("C7", "Dó com sétima", "7", 0, [x, 3, 2, 3, 1, 0], [x, 3, 2, 4, 1, x]),
  // menores com sétima
  open("Am7", "Lá menor com sétima", "m7", 9, [x, 0, 2, 0, 1, 0], [x, x, 2, x, 1, x]),
  open("Em7", "Mi menor com sétima", "m7", 4, [0, 2, 0, 0, 0, 0], [x, 2, x, x, x, x]),
  open("Dm7", "Ré menor com sétima", "m7", 2, [x, x, 0, 2, 1, 1], [x, x, x, 2, 1, 1], {
    barre: { fret: 1, finger: 1, from: 4, to: 5 },
  }),
  // sétima maior
  open("Cmaj7", "Dó com sétima maior", "maj7", 0, [x, 3, 2, 0, 0, 0], [x, 3, 2, x, x, x]),
  open("Fmaj7", "Fá com sétima maior", "maj7", 5, [x, x, 3, 2, 1, 0], [x, x, 3, 2, 1, x]),
  open("Amaj7", "Lá com sétima maior", "maj7", 9, [x, 0, 2, 1, 2, 0], [x, x, 2, 1, 3, x]),
  open("Dmaj7", "Ré com sétima maior", "maj7", 2, [x, x, 0, 2, 2, 2], [x, x, x, 1, 2, 3]),
  // suspensos e add9
  open("Dsus2", "Ré com 2ª suspensa", "sus2", 2, [x, x, 0, 2, 3, 0], [x, x, x, 1, 3, x]),
  open("Dsus4", "Ré com 4ª suspensa", "sus4", 2, [x, x, 0, 2, 3, 3], [x, x, x, 1, 3, 4]),
  open("Asus2", "Lá com 2ª suspensa", "sus2", 9, [x, 0, 2, 2, 0, 0], [x, x, 1, 2, x, x]),
  open("Asus4", "Lá com 4ª suspensa", "sus4", 9, [x, 0, 2, 2, 3, 0], [x, x, 1, 2, 4, x]),
  open("Esus4", "Mi com 4ª suspensa", "sus4", 4, [0, 2, 2, 2, 0, 0], [x, 2, 3, 4, x, x]),
  open("Cadd9", "Dó com nona", "add9", 0, [x, 3, 2, 0, 3, 0], [x, 2, 1, x, 3, x]),
  open("Gsus4", "Sol com 4ª suspensa", "sus4", 7, [3, x, 0, 0, 1, 3], [2, x, x, x, 1, 3]),
  // F sem pestana completa
  open("F", "Fá maior", "maior", 5, [x, x, 3, 2, 1, 1], [x, x, 3, 2, 1, 1], {
    barre: { fret: 1, finger: 1, from: 4, to: 5 },
    position: "Pestana pequena na casa 1 (só cordas 2 e 1)",
  }),
  // inversões: outro baixo (muito usadas no louvor para o baixo "caminhar")
  open("G/B", "Sol com baixo em Si", "maior", 7, [x, 2, 0, 0, 3, 3], [x, 1, x, x, 3, 4], { bass: 11 }),
  open("D/F#", "Ré com baixo em Fá♯", "maior", 2, [2, x, 0, 2, 3, 2], [2, x, x, 1, 4, 3], { bass: 6 }),
  open("C/E", "Dó com baixo em Mi", "maior", 0, [0, 3, 2, 0, 1, 0], [x, 3, 2, x, 1, x], { bass: 4 }),
  open("C/G", "Dó com baixo em Sol", "maior", 0, [3, 3, 2, 0, 1, 0], [4, 3, 2, x, 1, x], { bass: 7 }),
  open("A/C#", "Lá com baixo em Dó♯", "maior", 9, [x, 4, 2, 2, 2, x], [x, 4, 1, 1, 1, x], {
    bass: 1,
    barre: { fret: 2, finger: 1, from: 2, to: 4 },
  }),
  open("Am/G", "Lá menor com baixo em Sol", "menor", 9, [3, 0, 2, 2, 1, 0], [4, x, 2, 3, 1, x], { bass: 7 }),
  open("F/A", "Fá com baixo em Lá", "maior", 5, [x, 0, 3, 2, 1, 1], [x, x, 3, 2, 1, 1], {
    bass: 9,
    barre: { fret: 1, finger: 1, from: 4, to: 5 },
  }),
  open("Em/D", "Mi menor com baixo em Ré", "menor", 4, [x, x, 0, 0, 0, 0], [x, x, x, x, x, x], {
    bass: 2,
    position: "Só as quatro cordas agudas, soltas",
  }),
]

/** Ordem do dicionário no PDF. */
export const CHORD_ORDER = ["C", "D", "E", "G", "A", "Dm", "Em", "Am"] as const

export const FINGER_NAMES: Record<number, string> = {
  1: "indicador",
  2: "médio",
  3: "anelar",
  4: "mínimo",
}

/** Nota (MIDI) de cada corda solta na afinação do acorde. */
export function openStringsMidi(tuning: string): number[] {
  return getTuning(tuning).strings.map((n) => parseNote(n).midi)
}

/** Notas (MIDI) que soam no acorde, da mais grave para a mais aguda. */
export function chordMidiNotes(chord: Chord): number[] {
  const open = openStringsMidi(chord.tuning)
  return chord.frets.flatMap((fret, i) => (fret === null ? [] : [open[i] + fret]))
}

/** Frequências das cordas tocadas no acorde, da mais grave para a mais aguda. */
export function chordFrequencies(chord: Chord, a4 = 440): number[] {
  return chordMidiNotes(chord).map((m) => midiToFrequency(m, a4))
}
