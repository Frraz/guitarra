/**
 * "Amplificador" com distorção para os power chords.
 *
 * Cadeia: passa-altas (aperta o grave antes de distorcer) → ganho → saturação
 * (curva tanh com oversampling) → passa-altas 80 Hz → passa-baixas ~4,5 kHz,
 * que imita o alto-falante e corta o chiado → volume → saída principal.
 */
import { getAudioContext, getMasterOutput } from "./audio-context"
import { getRoomSend } from "./body"

let input: GainNode | null = null

function saturationCurve(amount: number, size = 2048) {
  const curve = new Float32Array(size)
  const norm = Math.tanh(amount)
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1
    curve[i] = Math.tanh(amount * x) / norm
  }
  return curve
}

/** Entrada do amplificador (criada na primeira vez). */
export function getAmpInput(): AudioNode {
  if (input) return input
  const ctx = getAudioContext()

  input = ctx.createGain()
  input.gain.value = 1

  const tighten = ctx.createBiquadFilter()
  tighten.type = "highpass"
  tighten.frequency.value = 110

  const drive = ctx.createGain()
  drive.gain.value = 16

  const shaper = ctx.createWaveShaper()
  shaper.curve = saturationCurve(2.6)
  shaper.oversample = "4x"

  const lowCut = ctx.createBiquadFilter()
  lowCut.type = "highpass"
  lowCut.frequency.value = 80

  const speaker = ctx.createBiquadFilter()
  speaker.type = "lowpass"
  speaker.frequency.value = 4500
  speaker.Q.value = 0.8

  const mid = ctx.createBiquadFilter()
  mid.type = "peaking"
  mid.frequency.value = 700
  mid.Q.value = 0.9
  mid.gain.value = -3

  const volume = ctx.createGain()
  volume.gain.value = 0.2

  input
    .connect(tighten)
    .connect(drive)
    .connect(shaper)
    .connect(lowCut)
    .connect(mid)
    .connect(speaker)
    .connect(volume)
    .connect(getMasterOutput())
  // um pouco de sala também no som distorcido
  const send = ctx.createGain()
  send.gain.value = 0.35
  volume.connect(send).connect(getRoomSend())
  return input
}
