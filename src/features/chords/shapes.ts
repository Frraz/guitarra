/**
 * Gerador de acordes: calcula trastes e dedos a partir da nota raiz e da corda
 * onde ela fica. Funções puras — o resultado é conferido nos testes, que checam
 * as notas que soam em todos os acordes gerados.
 */
import { portugueseName } from "@/lib/music/notes"

import type { Chord, ChordQuality, Six } from "./chords"

/** Grafia usada no app para cada classe de nota (como nas cifras de rock). */
export const NOTE_SPELLING = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"] as const

/** Classe da corda solta (afinação padrão): 6ª = E, 5ª = A, 4ª = D. Drop D: 6ª = D. */
const PC_E = 4
const PC_A = 9
const PC_D = 2

const mod12 = (n: number) => ((n % 12) + 12) % 12

/** Parte segura para ids ("C#" → "Cs"). */
export const noteKey = (pc: number) => NOTE_SPELLING[mod12(pc)].replace("#", "s")

export function noteName(pc: number) {
  return NOTE_SPELLING[mod12(pc)]
}

const NAME_SUFFIX: Record<ChordQuality, string> = {
  power: "",
  maior: " maior",
  menor: " menor",
  "7": " com sétima",
  m7: " menor com sétima",
  maj7: " com sétima maior",
  sus2: " com 2ª suspensa",
  sus4: " com 4ª suspensa",
  add9: " com nona",
}

const SYMBOL_SUFFIX: Record<ChordQuality, string> = {
  power: "5",
  maior: "",
  menor: "m",
  "7": "7",
  m7: "m7",
  maj7: "maj7",
  sus2: "sus2",
  sus4: "sus4",
  add9: "add9",
}

export function chordName(pc: number, quality: ChordQuality, bass?: number) {
  const pt = portugueseName(noteName(pc))
  const base = quality === "power" ? `Power chord de ${pt}` : `${pt}${NAME_SUFFIX[quality]}`
  return bass === undefined ? base : `${base} com baixo em ${portugueseName(noteName(bass))}`
}

export function symbolOf(pc: number, quality: ChordQuality, bass?: number) {
  const base = `${noteName(pc)}${SYMBOL_SUFFIX[quality]}`
  return bass === undefined ? base : `${base}/${noteName(bass)}`
}

const x = null

// ------------------------------------------------------------- power chords

/** Power chord com raiz na 6ª corda (afinação padrão). Casa 0 = E5 com cordas soltas. */
export function powerChordRoot6(pc: number): Chord {
  const f = mod12(pc - PC_E)
  const frets: Six<number | null> = [f, f + 2, f + 2, x, x, x]
  const fingers: Six<number | null> = f === 0 ? [x, 2, 3, x, x, x] : [1, 3, 4, x, x, x]
  return {
    id: `pc-r6-${noteKey(pc)}`,
    symbol: symbolOf(pc, "power"),
    name: chordName(pc, "power"),
    quality: "power",
    family: "power",
    root: mod12(pc),
    tuning: "padrao",
    frets,
    fingers,
    position: f === 0 ? "Cordas soltas, raiz na 6ª corda" : `Raiz na 6ª corda, casa ${f}`,
  }
}

/** Power chord com raiz na 5ª corda (afinação padrão). Casa 0 = A5 com cordas soltas. */
export function powerChordRoot5(pc: number): Chord {
  const f = mod12(pc - PC_A)
  const frets: Six<number | null> = [x, f, f + 2, f + 2, x, x]
  const fingers: Six<number | null> = f === 0 ? [x, x, 1, 2, x, x] : [x, 1, 3, 4, x, x]
  return {
    id: `pc-r5-${noteKey(pc)}`,
    symbol: symbolOf(pc, "power"),
    name: chordName(pc, "power"),
    quality: "power",
    family: "power",
    root: mod12(pc),
    tuning: "padrao",
    frets,
    fingers,
    position: f === 0 ? "Cordas soltas, raiz na 5ª corda" : `Raiz na 5ª corda, casa ${f}`,
  }
}

/** D5 com a 4ª corda solta (o terceiro power chord "solto", junto de E5 e A5). */
export function powerChordOpenD(): Chord {
  return {
    id: "pc-r4-D",
    symbol: "D5",
    name: chordName(PC_D, "power"),
    quality: "power",
    family: "power",
    root: PC_D,
    tuning: "padrao",
    frets: [x, x, 0, 2, 3, x],
    fingers: [x, x, x, 1, 3, x],
    position: "Cordas soltas, raiz na 4ª corda",
  }
}

/** Afinações drop (desenho em Drop D): power chord de um dedo só, deitado nas três cordas graves. */
export function powerChordDropD(pc: number): Chord {
  const f = mod12(pc - PC_D)
  const open = f === 0
  return {
    id: `pc-dropd-${noteKey(pc)}`,
    symbol: symbolOf(pc, "power"),
    name: chordName(pc, "power"),
    quality: "power",
    family: "drop-d",
    root: mod12(pc),
    tuning: "drop-d",
    frets: [f, f, f, x, x, x],
    fingers: open ? [x, x, x, x, x, x] : [1, 1, 1, x, x, x],
    barre: open ? undefined : { fret: f, finger: 1, from: 0, to: 2 },
    position: open ? "Três cordas soltas (afinação drop)" : `Um dedo nas cordas 6, 5 e 4, casa ${f}`,
  }
}

// ------------------------------------------------------------------ pestanas

/** Tipos com desenho de pestana gerado (forma de Mi e forma de Lá). */
export type BarreQuality = "maior" | "menor" | "7" | "m7" | "maj7" | "sus4"

export const BARRE_QUALITIES: BarreQuality[] = ["maior", "menor", "7", "m7", "maj7", "sus4"]

/** Parte do id de cada tipo ("maior" → "", "menor" → "m"…), mantendo os ids antigos. */
const ID_PART: Record<BarreQuality, string> = { maior: "", menor: "m", "7": "7", m7: "m7", maj7: "maj7", sus4: "sus4" }

type Offsets = { frets: Six<number | null>; fingers: Six<number | null>; barre?: [number, number] }

/** Desenhos relativos à casa da pestana (f): trastes como deslocamento, null = não tocar. */
const E_SHAPES: Record<BarreQuality, Offsets> = {
  maior: { frets: [0, 2, 2, 1, 0, 0], fingers: [1, 3, 4, 2, 1, 1], barre: [0, 5] },
  menor: { frets: [0, 2, 2, 0, 0, 0], fingers: [1, 3, 4, 1, 1, 1], barre: [0, 5] },
  "7": { frets: [0, 2, 0, 1, 0, 0], fingers: [1, 3, 1, 2, 1, 1], barre: [0, 5] },
  m7: { frets: [0, 2, 0, 0, 0, 0], fingers: [1, 3, 1, 1, 1, 1], barre: [0, 5] },
  maj7: { frets: [0, x, 1, 1, 0, x], fingers: [1, x, 3, 4, 2, x] },
  sus4: { frets: [0, 2, 2, 2, 0, 0], fingers: [1, 2, 3, 4, 1, 1], barre: [0, 5] },
}

const A_SHAPES: Record<BarreQuality, Offsets> = {
  maior: { frets: [x, 0, 2, 2, 2, 0], fingers: [x, 1, 2, 3, 4, 1], barre: [1, 5] },
  menor: { frets: [x, 0, 2, 2, 1, 0], fingers: [x, 1, 3, 4, 2, 1], barre: [1, 5] },
  "7": { frets: [x, 0, 2, 0, 2, 0], fingers: [x, 1, 3, 1, 4, 1], barre: [1, 5] },
  m7: { frets: [x, 0, 2, 0, 1, 0], fingers: [x, 1, 3, 1, 2, 1], barre: [1, 5] },
  maj7: { frets: [x, 0, 2, 1, 2, 0], fingers: [x, 1, 3, 2, 4, 1], barre: [1, 5] },
  sus4: { frets: [x, 0, 2, 2, 3, 0], fingers: [x, 1, 2, 3, 4, 1], barre: [1, 5] },
}

function barreShape(pc: number, quality: BarreQuality, form: "e" | "a"): Chord | null {
  const f = mod12(pc - (form === "e" ? PC_E : PC_A))
  // casa 0 seria o acorde aberto, que já existe no dicionário
  if (f === 0) return null
  const shape = (form === "e" ? E_SHAPES : A_SHAPES)[quality]
  const frets = shape.frets.map((o) => (o === null ? null : f + o)) as Six<number | null>
  return {
    id: `bar-${form}${ID_PART[quality]}-${noteKey(pc)}`,
    symbol: symbolOf(pc, quality),
    name: chordName(pc, quality),
    quality,
    family: "pestana",
    root: mod12(pc),
    tuning: "padrao",
    frets,
    fingers: shape.fingers,
    barre: shape.barre ? { fret: f, finger: 1, from: shape.barre[0], to: shape.barre[1] } : undefined,
    position: shape.barre
      ? `Pestana na casa ${f}, forma de ${form === "e" ? "Mi" : "Lá"}`
      : `Casa ${f}, forma de ${form === "e" ? "Mi" : "Lá"} (sem pestana)`,
  }
}

/**
 * Pestana na forma de Mi (raiz na 6ª corda). A casa 0 seria o acorde aberto
 * (E/Em…), que já existe no dicionário — por isso só de 1 a 11.
 */
export function barreEShape(pc: number, quality: BarreQuality): Chord | null {
  return barreShape(pc, quality, "e")
}

/** Pestana na forma de Lá (raiz na 5ª corda). Casa 0 = A/Am… abertos. */
export function barreAShape(pc: number, quality: BarreQuality): Chord | null {
  return barreShape(pc, quality, "a")
}

// ------------------------------------------------------------------ desenho

/**
 * Janela de casas que o diagrama mostra (5 casas). Se tudo cabe nas 5 primeiras,
 * começa na pestana do braço (base 1); senão começa na casa mais baixa usada.
 */
export function diagramBaseFret(frets: readonly (number | null)[], visible = 5): number {
  const pressed = frets.filter((f): f is number => f !== null && f > 0)
  if (pressed.length === 0) return 1
  const max = Math.max(...pressed)
  if (max <= visible) return 1
  return Math.min(...pressed)
}
