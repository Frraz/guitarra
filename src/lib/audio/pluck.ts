/**
 * Som de corda dedilhada via síntese Karplus-Strong.
 *
 * A linha de atraso usa um filtro passa-tudo para o atraso fracionário,
 * então a afinação do som é exata (essencial para o tom de referência do afinador).
 */
import { getAmpInput } from "./amp"
import { resumeAudio } from "./audio-context"
import { getCleanInput } from "./body"

type PluckOptions = {
  /** duração renderizada em segundos */
  duration?: number
  /** tempo (s) para o som cair 60 dB */
  t60?: number
  /** 0..1 — quanto maior, mais brilhante o ataque */
  brightness?: number
  /** posição da palheta relativa ao comprimento da corda (0..0.5) */
  pickPosition?: number
  seed?: number
}

/** PRNG determinístico (mulberry32): mesmo som toda vez e testes estáveis. */
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Renderiza as amostras de uma corda dedilhada (função pura, testável). */
export function renderPluck(
  frequency: number,
  sampleRate: number,
  {
    duration = 3,
    t60 = 3.2,
    brightness = 0.55,
    pickPosition = 0.14,
    seed = 7,
  }: PluckOptions = {}
): Float32Array {
  const length = Math.floor(sampleRate * duration)
  const out = new Float32Array(length)
  const period = sampleRate / frequency

  // atraso total do loop = N (buffer) + 0,5 (média) + d (passa-tudo)
  const n = Math.max(2, Math.floor(period - 0.6))
  const d = period - 0.5 - n
  const c = (1 - d) / (1 + d)
  const loss = 10 ** (-3 / (t60 * frequency))

  // excitação: ruído suavizado + filtro de posição da palheta
  const random = mulberry32(seed)
  const line = new Float32Array(n)
  let lp = 0
  const smooth = 1 - Math.min(0.95, Math.max(0.05, brightness))
  for (let i = 0; i < n; i++) {
    const white = random() * 2 - 1
    lp = lp + (1 - smooth) * (white - lp)
    line[i] = lp
  }
  const pick = Math.max(1, Math.round(n * pickPosition))
  for (let i = n - 1; i >= pick; i--) line[i] -= line[i - pick]
  let mean = 0
  for (let i = 0; i < n; i++) mean += line[i]
  mean /= n
  for (let i = 0; i < n; i++) line[i] -= mean

  let idx = 0
  let prev = 0
  let apIn = 0
  let apOut = 0
  for (let i = 0; i < length; i++) {
    const cur = line[idx]
    out[i] = cur
    const avg = loss * 0.5 * (cur + prev)
    prev = cur
    const ap = c * avg + apIn - c * apOut
    apIn = avg
    apOut = ap
    line[idx] = ap
    idx = idx + 1 === n ? 0 : idx + 1
  }

  // normaliza e aplica fade-out curto para não estalar
  let peak = 0
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(out[i]))
  const gain = peak > 0 ? 0.85 / peak : 1
  const fade = Math.min(length, Math.floor(sampleRate * 0.06))
  for (let i = 0; i < length; i++) {
    const tail = i >= length - fade ? (length - i) / fade : 1
    out[i] *= gain * tail
  }
  return out
}

const bufferCache = new Map<string, AudioBuffer>()

type Tone = {
  palmMute?: boolean
  /** corda abafada pela mão esquerda: só o "tchk" da palhetada (chuck) */
  dead?: boolean
  /** ataque mais brilhante (palhetada para cima, que pega as cordas por baixo) */
  bright?: boolean
}

function getPluckBuffer(
  ctx: BaseAudioContext,
  frequency: number,
  duration: number,
  { palmMute = false, dead = false, bright = false }: Tone = {}
) {
  const kind = dead ? "dead" : palmMute ? "pm" : bright ? "bright" : "open"
  const key = `${frequency.toFixed(3)}:${ctx.sampleRate}:${duration}:${kind}`
  let buffer = bufferCache.get(key)
  if (!buffer) {
    // palm mute: a corda morre rápido e perde brilho (a lateral da mão abafa).
    // chuck: a corda nem chega a vibrar, sobra o ruído brilhante do ataque.
    const samples = renderPluck(frequency, ctx.sampleRate, {
      duration,
      t60: dead ? 0.035 : palmMute ? 0.16 : frequency < 120 ? 4 : 3,
      brightness: dead ? 0.9 : palmMute ? 0.32 : bright ? 0.68 : 0.55,
      // para cima a palheta pega a corda mais perto da ponte: timbre mais fino
      pickPosition: bright ? 0.1 : 0.14,
    })
    buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
    buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0)
    bufferCache.set(key, buffer)
  }
  return buffer
}

type Voice = { source: AudioBufferSourceNode; gain: GainNode }

/** Notas ainda soando por grupo — uma nova palhetada abafa a anterior, como na guitarra real. */
const voices = new Map<string, Voice[]>()

export function choke(group: string, at: number) {
  for (const v of voices.get(group) ?? []) {
    v.gain.gain.setTargetAtTime(0, at, 0.012)
    try {
      v.source.stop(at + 0.15)
    } catch {
      // já parada
    }
  }
  voices.set(group, [])
}

type ScheduleOptions = Tone & {
  when?: number
  volume?: number
  duration?: number
  /** passa pelo amplificador com distorção */
  distorted?: boolean
  /** grupo de vozes: a próxima palhetada do mesmo grupo abafa esta */
  group?: string
  /** posição no estéreo, −1 (esquerda) a 1 (direita) */
  pan?: number
}

/** Graves um pouco à esquerda, agudos um pouco à direita, como ouvindo de frente para a guitarra. */
export function panForFrequency(frequency: number) {
  const octavesAboveLowE = Math.log2(Math.max(1, frequency) / 82.41)
  return Math.max(-0.3, Math.min(0.3, (octavesAboveLowE / 3 - 0.5) * 0.6))
}

/**
 * Agenda uma nota no AudioContext.
 * @param when tempo do AudioContext; se omitido, toca imediatamente.
 */
export function schedulePluck(
  ctx: AudioContext,
  frequency: number,
  {
    when,
    volume = 0.7,
    duration = 3,
    palmMute = false,
    dead = false,
    bright = false,
    distorted = false,
    group,
    pan,
  }: ScheduleOptions = {}
) {
  const source = ctx.createBufferSource()
  source.buffer = getPluckBuffer(
    ctx,
    frequency,
    dead ? 0.12 : palmMute ? 0.5 : duration,
    { palmMute, dead, bright }
  )
  const gain = ctx.createGain()
  gain.gain.value = volume
  const panner = ctx.createStereoPanner()
  panner.pan.value = pan ?? panForFrequency(frequency)
  source
    .connect(gain)
    .connect(panner)
    .connect(distorted ? getAmpInput() : getCleanInput())
  source.start(when ?? ctx.currentTime)
  if (group) {
    const list = voices.get(group) ?? []
    list.push({ source, gain })
    voices.set(group, list)
  }
  return source
}

/** Toca uma nota (ex.: tom de referência de uma corda). */
export async function playNote(frequency: number, volume = 0.8) {
  const ctx = await resumeAudio()
  return schedulePluck(ctx, frequency, { volume, duration: 4 })
}

type StrumOptions = Tone & {
  when?: number
  /** atraso entre uma corda e a próxima (s) */
  spread?: number
  volume?: number
  distorted?: boolean
  group?: string
  /** para cima: das agudas para as graves, só as cordas de cima do acorde */
  direction?: "down" | "up"
}

/** Cordas que a palhetada para cima pega: as 4 mais agudas (ou todas, se forem poucas). */
export function upStrokeStrings<T>(frequencies: T[]): T[] {
  return frequencies.slice(-4).reverse()
}

/**
 * Palhetada: para baixo dispara as cordas da mais grave para a mais aguda;
 * para cima, o contrário, pegando só as de cima. A palhetada nova abafa a anterior.
 * @param frequencies uma frequência por corda tocada, da mais grave para a mais aguda
 */
export function scheduleStrum(
  ctx: AudioContext,
  frequencies: number[],
  {
    when,
    spread,
    volume,
    palmMute = false,
    dead = false,
    distorted = false,
    group,
    direction = "down",
  }: StrumOptions = {}
) {
  const start = when ?? ctx.currentTime
  if (group) choke(group, start)
  const up = direction === "up"
  const strings = up ? upStrokeStrings(frequencies) : frequencies
  const gap =
    spread ??
    (dead ? 0.006 : palmMute ? 0.004 : distorted ? 0.008 : up ? 0.016 : 0.026)
  const base = volume ?? (distorted ? 0.5 : 0.42)
  // para cima soa mais leve; o chuck é só um estalo
  const level = dead ? base * 0.55 : up ? base * 0.74 : base
  const last = strings.length - 1
  strings.forEach((f, i) => {
    // mão humana: cada corda chega um pouco antes ou depois e com força diferente.
    // Na descida, a primeira corda (a do baixo) sai mais forte; na subida, a aguda.
    const jitter = (Math.random() - 0.5) * 0.003
    const velocity =
      level *
      (0.94 + Math.random() * 0.1) *
      (i === 0 ? 1.08 : 1 - (i / Math.max(1, last)) * 0.08)
    schedulePluck(ctx, f, {
      when: start + Math.max(0, i * gap + jitter),
      volume: velocity,
      duration: 3,
      palmMute,
      dead,
      bright: up && !palmMute && !dead,
      distorted,
      group,
    })
  })
  if (dead) scheduleScratch(ctx, start, base, distorted)
}

let scratchNoise: AudioBuffer | null = null

/** Chuck: o "tchk" percussivo das cordas abafadas batendo nos trastes. */
function scheduleScratch(
  ctx: AudioContext,
  when: number,
  level: number,
  distorted: boolean
) {
  if (!scratchNoise || scratchNoise.sampleRate !== ctx.sampleRate) {
    const length = Math.floor(ctx.sampleRate * 0.06)
    scratchNoise = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = scratchNoise.getChannelData(0)
    let seed = 99
    for (let i = 0; i < length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0
      data[i] = (seed / 4294967296) * 2 - 1
    }
  }
  const source = ctx.createBufferSource()
  source.buffer = scratchNoise
  const band = ctx.createBiquadFilter()
  band.type = "bandpass"
  band.frequency.value = 1900
  band.Q.value = 0.9
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, when)
  env.gain.exponentialRampToValueAtTime(
    level * (distorted ? 0.35 : 0.9),
    when + 0.003
  )
  env.gain.exponentialRampToValueAtTime(0.0001, when + 0.045)
  source
    .connect(band)
    .connect(env)
    .connect(distorted ? getAmpInput() : getCleanInput())
  source.start(when)
  source.stop(when + 0.06)
}

/**
 * Notas dedilhadas: soam sem abafar as anteriores (o arpejo fica soando),
 * exceto quando `chokeFirst` é verdadeiro (troca de acorde).
 */
export function schedulePick(
  ctx: AudioContext,
  frequency: number,
  {
    when,
    volume = 0.5,
    distorted = false,
    group,
    chokeFirst = false,
  }: {
    when: number
    volume?: number
    distorted?: boolean
    group?: string
    chokeFirst?: boolean
  }
) {
  if (group && chokeFirst) choke(group, when)
  schedulePluck(ctx, frequency, { when, volume, duration: 3, distorted, group })
}

export async function playStrum(
  frequencies: number[],
  { distorted = false }: { distorted?: boolean } = {}
) {
  const ctx = await resumeAudio()
  scheduleStrum(ctx, frequencies, {
    when: ctx.currentTime + 0.01,
    distorted,
    group: "preview",
  })
}
