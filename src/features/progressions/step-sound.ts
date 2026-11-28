/**
 * O que soa em cada passo da levada, para um acorde: função pura (testada),
 * usada pelo player para agendar o áudio.
 */
import { openStringsMidi, type Chord } from "@/features/chords/chords"
import { midiToFrequency } from "@/lib/music/notes"

import type { Step } from "./patterns"

export type StepSound =
  | { kind: "strum"; frequencies: number[]; direction: "down" | "up"; palmMute: boolean; dead: boolean; accent: boolean }
  | { kind: "pick"; frequency: number }
  /** notas tocadas juntas, sem arrastar (pinça dos dedos) */
  | { kind: "pinch"; frequencies: number[] }

/** Notas do acorde por corda (índice 0 = 6ª corda), null nas cordas que não tocam. */
function stringNotes(chord: Chord, a4: number): (number | null)[] {
  const open = openStringsMidi(chord.tuning)
  return chord.frets.map((fret, i) => (fret === null ? null : midiToFrequency(open[i] + fret, a4)))
}

export function soundForStep(step: Step, chord: Chord, a4 = 440): StepSound | null {
  if (step === "-") return null
  const notes = stringNotes(chord, a4)
  const sounding = notes.filter((n): n is number => n !== null)
  if (sounding.length === 0) return null
  switch (step) {
    case "x":
    case "X":
    case "m":
      return {
        kind: "strum",
        frequencies: sounding,
        direction: "down",
        palmMute: step === "m",
        dead: false,
        accent: step === "X",
      }
    case "u":
    case "n":
      return { kind: "strum", frequencies: sounding, direction: "up", palmMute: step === "n", dead: false, accent: false }
    case "k":
      return { kind: "strum", frequencies: sounding, direction: "down", palmMute: false, dead: true, accent: false }
    case "b":
      return { kind: "pick", frequency: sounding[0] }
    case "p":
    case "P": {
      // as três cordas agudas que soam (e o baixo, na pinça com polegar)
      const top = sounding.slice(-3)
      return { kind: "pinch", frequencies: step === "P" && sounding.length > 3 ? [sounding[0], ...top] : top }
    }
    default: {
      // dedilhado: a corda pedida; se o acorde não usa essa corda, a nota
      // equivalente contando de cima (1 = a mais aguda que soa)
      const n = Number(step)
      const exact = notes[6 - n]
      const fallback = sounding[Math.max(0, sounding.length - n)]
      return { kind: "pick", frequency: exact ?? fallback }
    }
  }
}
