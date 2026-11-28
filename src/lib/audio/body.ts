/**
 * "Corpo" da guitarra limpa e uma sala pequena.
 *
 * O Karplus-Strong sozinho soa como uma corda presa numa tábua: seco e meio
 * metálico. Aqui o som passa por ressonâncias de caixa (graves encorpados,
 * médios-agudos com presença, agudos arredondados) e ganha um pouco de
 * ambiência de sala (reverb curto por convolução com resposta sintética).
 *
 *   corda → [corpo: EQ de ressonâncias] ─┬─────────────→ saída
 *                                        └→ sala (wet) ─→ saída
 * O amplificador com distorção também manda um pouco para a mesma sala.
 */
import { getAudioContext, getMasterOutput } from "./audio-context"

let cleanInput: GainNode | null = null
let roomSend: GainNode | null = null

/** Resposta de sala sintética: ruído estéreo descorrelacionado com queda exponencial. */
export function roomImpulse(
  sampleRate: number,
  seconds = 0.9,
  decay = 3.2
): Float32Array[] {
  const length = Math.floor(sampleRate * seconds)
  const channels = [new Float32Array(length), new Float32Array(length)]
  let seed = 1234567
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (const data of channels) {
    // começa com um pequeno atraso (pré-delay) para o ataque continuar nítido
    const pre = Math.floor(sampleRate * 0.008)
    for (let i = pre; i < length; i++) {
      const t = (i - pre) / (length - pre)
      data[i] = (random() * 2 - 1) * (1 - t) ** decay
    }
  }
  return channels
}

/** Envio para a sala (criado na primeira vez). */
export function getRoomSend(): AudioNode {
  if (roomSend) return roomSend
  const ctx = getAudioContext()
  roomSend = ctx.createGain()
  roomSend.gain.value = 1

  const convolver = ctx.createConvolver()
  const ir = roomImpulse(ctx.sampleRate)
  const buffer = ctx.createBuffer(2, ir[0].length, ctx.sampleRate)
  ir.forEach((data, ch) =>
    buffer.copyToChannel(data as Float32Array<ArrayBuffer>, ch)
  )
  convolver.buffer = buffer

  // a sala não precisa de grave (embola) nem de agudo (chia)
  const hp = ctx.createBiquadFilter()
  hp.type = "highpass"
  hp.frequency.value = 220
  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 5200

  const wet = ctx.createGain()
  wet.gain.value = 0.22

  roomSend
    .connect(hp)
    .connect(convolver)
    .connect(lp)
    .connect(wet)
    .connect(getMasterOutput())
  return roomSend
}

function peaking(
  ctx: AudioContext,
  frequency: number,
  q: number,
  gain: number
) {
  const f = ctx.createBiquadFilter()
  f.type = "peaking"
  f.frequency.value = frequency
  f.Q.value = q
  f.gain.value = gain
  return f
}

/** Entrada do som limpo (criada na primeira vez). */
export function getCleanInput(): AudioNode {
  if (cleanInput) return cleanInput
  const ctx = getAudioContext()
  cleanInput = ctx.createGain()
  cleanInput.gain.value = 1

  // ressonâncias de corpo: ar da caixa (~110 Hz), madeira (~230 Hz),
  // um vale nos médios "de papelão" e presença em ~2,8 kHz
  const air = peaking(ctx, 110, 1.4, 3)
  const wood = peaking(ctx, 230, 1.2, 2)
  const boxy = peaking(ctx, 480, 1, -2.5)
  const presence = peaking(ctx, 2800, 0.9, 2)
  // arredonda o agudo metálico do Karplus-Strong
  const soft = ctx.createBiquadFilter()
  soft.type = "lowpass"
  soft.frequency.value = 7200
  soft.Q.value = 0.5

  const dry = ctx.createGain()
  dry.gain.value = 0.92

  cleanInput
    .connect(air)
    .connect(wood)
    .connect(boxy)
    .connect(presence)
    .connect(soft)
  soft.connect(dry).connect(getMasterOutput())
  const send = ctx.createGain()
  send.gain.value = 0.5
  soft.connect(send).connect(getRoomSend())
  return cleanInput
}
