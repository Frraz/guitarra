/**
 * Lógica pura do afinador: detecção de frequência (McLeod via pitchy),
 * suavização e escolha da corda-alvo. Sem dependência de microfone/DOM,
 * para poder ser testada com sinais sintéticos.
 */
import { PitchDetector } from "pitchy"

import { centsOff } from "@/lib/music/notes"

export const MIN_FREQUENCY = 40
export const MAX_FREQUENCY = 1200
export const MIN_CLARITY = 0.86

export type PitchReading = { frequency: number; clarity: number }

export function rms(buffer: ArrayLike<number>): number {
  let sum = 0
  for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i]
  return Math.sqrt(sum / buffer.length)
}

export function toDecibels(value: number): number {
  return value > 0 ? 20 * Math.log10(value) : -Infinity
}

export function peak(buffer: ArrayLike<number>): number {
  let max = 0
  for (let i = 0; i < buffer.length; i++) {
    const v = Math.abs(buffer[i])
    if (v > max) max = v
  }
  return max
}

/**
 * @param minClarity quão "limpa" a nota precisa ser. Sinal com distorção ou
 * efeitos da pedaleira tem clareza menor; a sensibilidade alta aceita isso.
 */
export function createPitchAnalyzer(size: number, minClarity = MIN_CLARITY) {
  const detector = PitchDetector.forFloat32Array(size)
  detector.clarityThreshold = 0.9
  return {
    minClarity,
    /** Retorna a leitura ou null quando o som não tem altura definida. */
    analyze(buffer: Float32Array, sampleRate: number): PitchReading | null {
      const [frequency, clarity] = detector.findPitch(buffer, sampleRate)
      if (!Number.isFinite(frequency)) return null
      if (clarity < this.minClarity) return null
      if (frequency < MIN_FREQUENCY || frequency > MAX_FREQUENCY) return null
      return { frequency, clarity }
    },
  }
}

/**
 * Suaviza leituras consecutivas com mediana; zera o histórico quando
 * a nota muda (salto maior que ~meio tom), para responder rápido à troca de corda.
 */
export class PitchSmoother {
  private history: number[] = []
  private readonly size: number

  constructor(size = 5) {
    this.size = size
  }

  push(frequency: number): number {
    const last = this.history[this.history.length - 1]
    if (last !== undefined && Math.abs(centsOff(frequency, last)) > 60) {
      this.history = []
    }
    this.history.push(frequency)
    if (this.history.length > this.size) this.history.shift()
    const sorted = [...this.history].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  }

  reset() {
    this.history = []
  }
}

/**
 * Suavização do afinador: mediana de 3 leituras (descarta leituras soltas
 * erradas) e depois média exponencial em cents. Parado, o ponteiro fica firme;
 * ao mexer na tarraxa, acompanha rápido (quanto maior a mudança, menos suaviza).
 * Troca de nota (salto de mais de ~meio tom) recomeça na hora.
 */
export class PitchTracker {
  private recent: number[] = []
  private value: number | null = null

  push(frequency: number): number {
    if (this.value !== null && Math.abs(centsOff(frequency, this.value)) > 60) this.reset()
    this.recent.push(frequency)
    if (this.recent.length > 3) this.recent.shift()
    const sorted = [...this.recent].sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)]
    if (this.value === null) {
      this.value = median
      return median
    }
    const diff = centsOff(median, this.value)
    // 0,18 parado … 0,6 quando a nota está andando
    const alpha = Math.min(0.6, 0.18 + Math.abs(diff) / 25)
    this.value = this.value * 2 ** ((alpha * diff) / 1200)
    return this.value
  }

  reset() {
    this.recent = []
    this.value = null
  }
}

export type ChannelPick = 0 | 1

/**
 * Canal automático: muitas interfaces USB mandam a guitarra só por um canal
 * (o outro fica mudo). Usa o canal com mais sinal, trocando só quando o outro
 * fica bem mais forte, para não ficar pulando.
 */
export function pickChannel(rmsLeft: number, rmsRight: number, current: ChannelPick): ChannelPick {
  const levels = [rmsLeft, rmsRight]
  const other: ChannelPick = current === 0 ? 1 : 0
  return levels[other] > levels[current] * 2 + 1e-6 ? other : current
}

/** Nomes que indicam interface de áudio/pedaleira USB (e não o microfone do notebook). */
const INTERFACE_RE = /usb|cube|cuvave|interface|guitar|guitarra|line in|scarlett|focusrite|behringer|umc|irig|zoom|boss|valeton|mooer|nux|m-?vave|line ?6|presonus|steinberg|audient|motu|codec/i
const BUILTIN_RE = /built-?in|interno|internal|webcam|camera|câmera|hda|sof-|alc\d|realtek|default|padrão|monitor of/i

/**
 * Entrada que parece ser a interface da guitarra, entre as disponíveis.
 * Retorna undefined se só houver microfones comuns.
 */
export function guessGuitarInput<T extends { deviceId: string; label: string }>(inputs: T[]): T | undefined {
  return inputs.find(
    (d) => d.deviceId !== "default" && d.deviceId !== "communications" && INTERFACE_RE.test(d.label) && !BUILTIN_RE.test(d.label)
  )
}

export type StringMatch = {
  index: number
  cents: number
  /** frequência efetivamente comparada (pode ter sido corrigida uma oitava abaixo) */
  frequency: number
}

function closest(frequency: number, targets: number[]): StringMatch {
  let best: StringMatch = { index: 0, cents: Infinity, frequency }
  targets.forEach((target, index) => {
    const cents = centsOff(frequency, target)
    if (Math.abs(cents) < Math.abs(best.cents)) best = { index, cents, frequency }
  })
  return best
}

/**
 * Escolhe a corda mais próxima no modo automático.
 * Microfones de notebook captam mal as fundamentais graves, então o detector às
 * vezes devolve o 2º harmônico (uma oitava acima). Se a leitura não bate com
 * nenhuma corda mas a oitava de baixo bate, usamos a oitava de baixo.
 */
export function matchString(frequency: number, targets: number[]): StringMatch {
  const direct = closest(frequency, targets)
  if (Math.abs(direct.cents) <= 60) return direct
  const octaveDown = closest(frequency / 2, targets)
  if (Math.abs(octaveDown.cents) < 35 && Math.abs(octaveDown.cents) < Math.abs(direct.cents)) {
    return octaveDown
  }
  // sinal com distorção às vezes engana o detector para uma oitava abaixo
  const octaveUp = closest(frequency * 2, targets)
  if (Math.abs(octaveUp.cents) < 25 && Math.abs(octaveUp.cents) < Math.abs(direct.cents)) {
    return octaveUp
  }
  return direct
}

/** Desvio em relação a uma corda fixa (modo manual), com a mesma correção de oitava. */
export function centsToTarget(frequency: number, target: number): { cents: number; frequency: number } {
  const direct = centsOff(frequency, target)
  const down = centsOff(frequency / 2, target)
  if (Math.abs(direct) > 600 && Math.abs(down) < 100) return { cents: down, frequency: frequency / 2 }
  return { cents: direct, frequency }
}
