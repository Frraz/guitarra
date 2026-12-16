/**
 * O som da tablatura: cada tempo vira notas de corda (Karplus-Strong de
 * src/lib/audio/pluck.ts) com as técnicas — ligados mais fracos, slide e bend
 * com a afinação deslizando, vibrato, palm mute, nota morta, harmônico e a
 * batida dos acordes arrastando as cordas na direção da palhetada.
 */
import { choke, schedulePluck } from "@/lib/audio/pluck"
import { midiToFrequency } from "@/lib/music/notes"

import type { Beat, Note } from "../model"

export type SynthOptions = {
  tuning: number[]
  capo: number
  /** semitons a mais (quando a gravação foi transposta, a tab acompanha) */
  transpose: number
  volume: number
  distorted: boolean
  a4?: number
}

const group = (s: number) => `rep-${s}`

/** Abafa todas as cordas (parar, pular, pausa na tab). */
export function chokeAll(at: number) {
  for (let s = 0; s < 6; s++) choke(group(s), at)
}

/** Semitons acima da corda solta em que soa o harmônico natural da casa. */
export function harmonicInterval(fret: number): number {
  switch (fret) {
    case 12:
      return 12
    case 7:
    case 19:
      return 19
    case 5:
    case 24:
      return 24
    case 4:
    case 9:
    case 16:
      return 28
    case 3:
      return 31
    default:
      return fret
  }
}

/** MIDI da nota que soa (com capo e transposição; harmônico vira o parcial). */
export function soundingMidi(note: Pick<Note, "s" | "f" | "t">, o: Pick<SynthOptions, "tuning" | "capo" | "transpose">) {
  const open = o.tuning[note.s] + o.capo + o.transpose
  return note.t === "hn" ? open + harmonicInterval(note.f) : open + note.f
}

/**
 * Agenda o tempo `beat` no instante `when` (relógio do AudioContext), com
 * `dur` segundos até o próximo tempo. `prev` é o tempo anterior (para slides).
 */
export function scheduleBeat(
  ctx: AudioContext,
  beat: Beat,
  prev: Beat | null,
  when: number,
  dur: number,
  o: SynthOptions
) {
  if (beat.n.length === 0) {
    // pausa: as cordas param (a não ser que o trecho seja "deixar soar")
    if (!beat.lr && !prev?.lr) chokeAll(when)
    return
  }
  const a4 = o.a4 ?? 440
  const notes = beat.n.filter((n) => !n.tie)
  if (notes.length === 0) return

  const chord = notes.length >= 3
  const order = beat.st === "u" ? [...notes].sort((a, b) => b.s - a.s) : [...notes].sort((a, b) => a.s - b.s)
  const spread = chord && beat.st ? (o.distorted ? 0.008 : beat.st === "u" ? 0.014 : 0.022) : chord ? 0.006 : 0
  const base = (chord ? 0.42 : notes.length === 2 ? 0.52 : 0.62) * o.volume

  order.forEach((note, i) => {
    const t = when + i * spread
    choke(group(note.s), t)
    const legato = note.t === "h" || note.t === "p" || note.t === "s" || note.t === "t"
    const frequency = midiToFrequency(soundingMidi(note, o), a4)
    const ring = Math.max(0.25, Math.min(beat.lr ? 6 : 4, dur * (beat.pm ? 1 : 3) + 0.4))
    const source = schedulePluck(ctx, frequency, {
      when: t,
      volume: base * (legato ? 0.6 : 1) * (beat.st === "u" ? 0.8 : 1),
      duration: ring,
      palmMute: Boolean(beat.pm),
      dead: note.t === "x",
      bright: note.t === "hn" || beat.st === "u",
      distorted: o.distorted,
      group: group(note.s),
    })
    if (note.t === "x") return

    const detune = source.detune
    // slide: chega deslizando da casa anterior na mesma corda
    if (note.t === "s") {
      const from = prev?.n.find((n) => n.s === note.s)?.f ?? Math.max(0, note.f - 2)
      const glide = Math.min(0.09, dur * 0.5)
      detune.setValueAtTime((from - note.f) * 100, t)
      detune.linearRampToValueAtTime(0, t + glide)
    }
    // bend: sobe até a nota alvo; "br" volta no fim do tempo
    if ((note.t === "b" || note.t === "br") && note.b) {
      const cents = note.b * 100
      const rise = Math.min(0.16, dur * 0.4)
      detune.setValueAtTime(0, t + 0.015)
      detune.linearRampToValueAtTime(cents, t + 0.015 + rise)
      if (note.t === "br") {
        detune.setValueAtTime(cents, t + Math.max(rise + 0.03, dur * 0.6))
        detune.linearRampToValueAtTime(0, t + Math.max(rise + 0.1, dur * 0.95))
      }
    }
    // vibrato: oscila ±25 cents a ~5,5 Hz depois do ataque
    if (note.v) {
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 5.5
      const depth = ctx.createGain()
      depth.gain.setValueAtTime(0, t)
      depth.gain.linearRampToValueAtTime(28, t + Math.min(0.25, dur * 0.4))
      lfo.connect(depth).connect(detune)
      lfo.start(t)
      lfo.stop(t + ring)
    }
  })
}
