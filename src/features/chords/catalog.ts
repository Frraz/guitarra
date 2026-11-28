/**
 * Catálogo de todos os acordes do app: os 8 do PDF, os abertos de repertório
 * (sétimas, suspensos, inversões) e os gerados (power chords nas 12 notas,
 * Drop D e pestanas maior/menor/7/m7/maj7/sus4).
 *
 * Para um formato novo, crie a função em `shapes.ts` e inclua aqui.
 */
import { prettyName } from "@/lib/music/notes"

import { CHORD_ORDER, CHORDS, OPEN_CHORDS, type Chord, type ChordQuality, type ChordTuning } from "./chords"
import {
  BARRE_QUALITIES,
  barreAShape,
  barreEShape,
  powerChordDropD,
  powerChordOpenD,
  powerChordRoot5,
  powerChordRoot6,
} from "./shapes"

const PCS = Array.from({ length: 12 }, (_, i) => i)

function build(): Chord[] {
  const list: Chord[] = CHORD_ORDER.map((id) => CHORDS[id])
  list.push(...OPEN_CHORDS)
  for (const pc of PCS) list.push(powerChordRoot6(pc))
  for (const pc of PCS) list.push(powerChordRoot5(pc))
  list.push(powerChordOpenD())
  for (const pc of PCS) list.push(powerChordDropD(pc))
  for (const quality of BARRE_QUALITIES) {
    for (const pc of PCS) {
      const e = barreEShape(pc, quality)
      const a = barreAShape(pc, quality)
      if (e) list.push(e)
      if (a) list.push(a)
    }
  }
  return list
}

export const ALL_CHORDS: readonly Chord[] = build()

const BY_ID = new Map(ALL_CHORDS.map((c) => [c.id, c]))

export function findChord(id: string): Chord | undefined {
  return BY_ID.get(id)
}

/** Busca um acorde pelo id. Lança erro se não existir (dados do app são validados nos testes). */
export function getChord(id: string): Chord {
  const chord = BY_ID.get(id)
  if (!chord) throw new Error(`Acorde desconhecido: "${id}"`)
  return chord
}

/**
 * O acorde pode ser tocado nesta afinação? Desenhos da afinação padrão que não
 * usam a 6ª corda valem também em Drop D (as outras cordas não mudam).
 */
export function isPlayableIn(chord: Chord, tuning: ChordTuning): boolean {
  if (chord.tuning === tuning) return true
  return tuning === "drop-d" && chord.tuning === "padrao" && chord.frets[0] === null
}

export function listChords({
  tuning,
  quality,
  root,
}: {
  tuning?: ChordTuning
  quality?: ChordQuality
  root?: number
} = {}): Chord[] {
  return ALL_CHORDS.filter(
    (c) =>
      (tuning === undefined || isPlayableIn(c, tuning)) &&
      (quality === undefined || c.quality === quality) &&
      (root === undefined || c.root === root)
  )
}

/** Símbolo com acidentes tipográficos: "Bb5" → "B♭5", "F#m" → "F♯m". */
export const prettySymbol = prettyName
