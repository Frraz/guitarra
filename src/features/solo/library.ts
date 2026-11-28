/**
 * Todos os exercícios de solo, o tom escolhido e o som de cada nota.
 */
import { midiToFrequency } from "@/lib/music/notes"
import { mod12 } from "@/lib/music/scales"

import { ESCALAS } from "./escalas"
import { keyShift, midiAt, shiftPositions, type Pos } from "./fretboard"
import type { LeadExercise, LeadNote, LeadStep, LeadTrack } from "./model"
import { TECNICA } from "./tecnica"

export const LEAD_TRACKS: LeadTrack[] = [TECNICA, ESCALAS]

export const LEAD_EXERCISES: LeadExercise[] = LEAD_TRACKS.flatMap((t) => t.exercises)

export function getLeadExercise(id: string | undefined): LeadExercise | undefined {
  return LEAD_EXERCISES.find((e) => e.id === id)
}

export function leadTrackOf(exercise: Pick<LeadExercise, "area">): LeadTrack {
  return LEAD_TRACKS.find((t) => t.id === exercise.area)!
}

export function leadSiblings(exercise: LeadExercise) {
  const list = leadTrackOf(exercise).exercises
  const i = list.findIndex((e) => e.id === exercise.id)
  return { prev: i > 0 ? list[i - 1] : undefined, next: list[i + 1] }
}

/**
 * Passos do exercício no tom escolhido (`delta` semitons a partir do original).
 * Desloca o desenho inteiro e mantém as casas dentro do braço.
 */
export function leadStepsInKey(exercise: LeadExercise, delta: number): { steps: LeadStep[]; shift: number } {
  if (!exercise.movable || exercise.root === undefined || mod12(delta) === 0) return { steps: exercise.steps, shift: 0 }
  const notes = exercise.steps.filter((s): s is LeadNote => s !== null)
  const shift = keyShift(notes, exercise.root, exercise.root + delta)
  const moved = shiftPositions(notes, shift)
  let i = 0
  const steps = exercise.steps.map((s) => (s === null ? null : moved[i++]))
  return { steps, shift: notes.length ? moved[0].fret - notes[0].fret : 0 }
}

/** Som de uma nota: frequência (bend = um tom acima) e volume (ligados soam mais baixo). */
export function leadNoteSound(note: LeadNote, a4 = 440): { frequency: number; volume: number } {
  const midi = midiAt(note) + (note.tech === "b" ? 2 : 0)
  const legato = note.tech === "h" || note.tech === "p" || note.tech === "/"
  return { frequency: midiToFrequency(midi, a4), volume: legato ? 0.34 : 0.5 }
}

/** Posições únicas usadas no exercício (para o braço). */
export function uniquePositions(steps: LeadStep[]): Pos[] {
  const seen = new Map<string, Pos>()
  for (const s of steps) if (s) seen.set(`${s.string}:${s.fret}`, { string: s.string, fret: s.fret })
  return [...seen.values()]
}
