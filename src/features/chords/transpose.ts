/**
 * Mudar o tom de uma progressão: cada acorde vira outro acorde do catálogo,
 * `delta` semitons acima/abaixo. Prefere acorde aberto quando existe; senão
 * pestana (ou power chord no mesmo tipo de desenho).
 * Também sugere o capotraste que deixa tudo em acordes abertos.
 */
import { portugueseName } from "@/lib/music/notes"
import { mod12 } from "@/lib/music/scales"

import { ALL_CHORDS, getChord, isPlayableIn } from "./catalog"
import type { Chord, ChordQuality, ChordTuning } from "./chords"

const isOpen = (c: Chord) => c.family === "pdf" || c.family === "aberto"

/** Simplificação quando o tipo não existe no tom novo (ex.: sus2 sem desenho). */
const SIMPLER: Partial<Record<ChordQuality, ChordQuality>> = {
  sus2: "maior",
  add9: "maior",
  sus4: "maior",
  maj7: "maior",
  "7": "maior",
  m7: "menor",
}

/** Primeira corda que soa (onde fica a raiz nos desenhos do app). */
const rootString = (c: Chord) => c.frets.findIndex((f) => f !== null)

function lowestFret(c: Chord) {
  const pressed = c.frets.filter((f): f is number => f !== null && f > 0)
  return pressed.length ? Math.min(...pressed) : 0
}

function candidates(root: number, quality: ChordQuality, bass: number | undefined, tuning: ChordTuning) {
  return ALL_CHORDS.filter(
    (c) => c.root === root && c.quality === quality && c.bass === bass && isPlayableIn(c, tuning)
  )
}

/** Melhor desenho para o acorde no tom novo. */
export function transposeChordId(id: string, delta: number, tuning: ChordTuning = "padrao"): string {
  const d = mod12(delta)
  if (d === 0) return id
  const chord = getChord(id)
  const root = mod12(chord.root + d)
  const bass = chord.bass === undefined ? undefined : mod12(chord.bass + d)

  let quality: ChordQuality | undefined = chord.quality
  let list = candidates(root, quality, bass, tuning)
  // inversão sem desenho: fica sem o baixo diferente
  if (list.length === 0 && bass !== undefined) list = candidates(root, quality, undefined, tuning)
  while (list.length === 0 && quality) {
    quality = SIMPLER[quality]
    if (quality) list = candidates(root, quality, undefined, tuning)
  }
  if (list.length === 0) return id

  if (chord.quality === "power") {
    // mesmo tipo de desenho (6ª, 5ª corda, Drop D), o mais perto da casa original
    const same = list.filter((c) => c.family === chord.family && rootString(c) === rootString(chord))
    const pool = same.length ? same : list.filter((c) => c.family === chord.family)
    const from = lowestFret(chord)
    return [...(pool.length ? pool : list)].sort((a, b) => Math.abs(lowestFret(a) - from) - Math.abs(lowestFret(b) - from))[0]
      .id
  }
  const open = list.find(isOpen)
  if (open) return open.id
  return [...list].sort((a, b) => lowestFret(a) - lowestFret(b))[0].id
}

/** Compassos da progressão no tom novo. */
export function transposeMeasures(measures: string[][], delta: number, tuning: ChordTuning = "padrao"): string[][] {
  if (mod12(delta) === 0) return measures
  return measures.map((m) => m.map((id) => transposeChordId(id, delta, tuning)))
}

/**
 * Capotraste: se os acordes no tom novo pedem pestana, procura a casa (1 a 7)
 * em que os mesmos acordes podem ser tocados como abertos.
 * Retorna a casa e os acordes "de desenho" (ids abertos) ou null.
 */
export function capoSuggestion(
  measures: string[][],
  delta: number,
  tuning: ChordTuning = "padrao"
): { fret: number; measures: string[][] } | null {
  if (tuning !== "padrao") return null
  const target = transposeMeasures(measures, delta, tuning)
  const chords = [...new Set(target.flat())].map(getChord)
  if (chords.every(isOpen) || chords.some((c) => c.quality === "power")) return null
  for (let fret = 1; fret <= 7; fret++) {
    // desenhos abertos tocados `fret` semitons abaixo do som real, mesmo tipo de acorde
    const ok = chords.every((real) => {
      const shape = getChord(transposeChordId(real.id, -fret, tuning))
      return isOpen(shape) && shape.quality === real.quality && mod12(shape.root + fret) === real.root
    })
    if (ok) return { fret, measures: target.map((m) => m.map((id) => transposeChordId(id, -fret, tuning))) }
  }
  return null
}

/** Tons escritos com bemóis; os demais (exceto Dó/Lá menor) usam sustenidos. */
const FLAT_KEYS = ["F", "Bb", "Eb", "Ab", "Db", "Gb", "Dm", "Gm", "Cm", "Fm", "Bbm", "Ebm"]
const SHARP_KEYS = ["G", "D", "A", "E", "B", "F#", "C#", "Em", "Bm", "F#m", "C#m", "G#m", "D#m"]

/** Pares sustenido ↔ bemol das notas pretas. */
const ENHARMONIC: [string, string][] = [
  ["C#", "Db"],
  ["D#", "Eb"],
  ["F#", "Gb"],
  ["G#", "Ab"],
  ["A#", "Bb"],
]

/**
 * Grafia do acorde conforme o tom: em Lá♭ maior o acorde é A♭ (não G♯);
 * em Si maior, D♯m (não E♭m). Muda só o símbolo e o nome.
 */
export function spellForKey(chord: Chord, key: string | undefined): Chord {
  if (!key) return chord
  const flats = FLAT_KEYS.includes(key)
  const sharps = SHARP_KEYS.includes(key)
  if (!flats && !sharps) return chord
  let symbol = chord.symbol
  let name = chord.name
  for (const [sharp, flat] of ENHARMONIC) {
    const [from, to] = flats ? [sharp, flat] : [flat, sharp]
    symbol = symbol.replace(new RegExp(`(^|/)${from.replace("#", "\\#")}`, "g"), `$1${to}`)
    name = name.replaceAll(portugueseName(from), portugueseName(to))
  }
  return symbol === chord.symbol && name === chord.name ? chord : { ...chord, symbol, name }
}
