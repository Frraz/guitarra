/** Afinações das músicas: as do afinador do app, em MIDI (6ª → 1ª). */
import { parseNote } from "@/lib/music/notes"
import { TUNINGS, type Tuning } from "@/features/tuner/tunings"
import type { ChordTuning } from "@/features/chords/chords"

import { tuningLetters } from "./model"

export const tuningMidi = (t: Tuning) => t.strings.map((n) => parseNote(n).midi)

/** Afinação do app que tem exatamente essas cordas (ou undefined). */
export function findTuning(midi: number[]): Tuning | undefined {
  return TUNINGS.find((t) => tuningMidi(t).every((m, i) => m === midi[i]))
}

export function tuningName(midi: number[]): string {
  return findTuning(midi)?.name ?? tuningLetters(midi)
}

/** Para escolher acordes do catálogo (que só tem desenhos em padrão e Drop D). */
export function chordTuningOf(midi: number[]): ChordTuning {
  return midi[0] === 38 && midi.slice(1).join() === "45,50,55,59,64" ? "drop-d" : "padrao"
}

export { TUNINGS }
