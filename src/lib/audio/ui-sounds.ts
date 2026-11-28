/**
 * Sons curtos de interface: acerto, erro e corda afinada. Discretos (volume
 * baixo, menos de meio segundo) e sintetizados, sem arquivos.
 */
import { getMasterOutput, resumeAudio } from "./audio-context"

type Tone = {
  frequency: number
  at: number
  duration: number
  volume: number
  type?: OscillatorType
}

function playTones(ctx: AudioContext, tones: Tone[]) {
  const out = getMasterOutput()
  const now = ctx.currentTime + 0.01
  for (const t of tones) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = t.type ?? "sine"
    osc.frequency.value = t.frequency
    const start = now + t.at
    // ataque curto e queda exponencial: soa como um sininho, sem clique
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(t.volume, start + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + t.duration)
    osc.connect(gain).connect(out)
    osc.start(start)
    osc.stop(start + t.duration + 0.02)
  }
}

/** Acerto: duas notas subindo (quinta justa). Erro: uma nota grave e abafada. */
export async function playAnswerSound(ok: boolean) {
  const ctx = await resumeAudio()
  if (ok) {
    playTones(ctx, [
      { frequency: 880, at: 0, duration: 0.18, volume: 0.07 },
      { frequency: 1318.5, at: 0.07, duration: 0.28, volume: 0.06 },
    ])
  } else {
    playTones(ctx, [
      { frequency: 196, at: 0, duration: 0.22, volume: 0.09, type: "triangle" },
    ])
  }
}

/** Corda afinada: um "ding" curto e agudo. */
export async function playTunedSound() {
  const ctx = await resumeAudio()
  playTones(ctx, [
    { frequency: 1567.98, at: 0, duration: 0.35, volume: 0.05 },
    { frequency: 3135.96, at: 0, duration: 0.2, volume: 0.015 },
  ])
}
