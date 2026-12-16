/**
 * Motor do metrônomo com agendamento "lookahead" (padrão "A Tale of Two Clocks"):
 * um relógio em Web Worker acorda a cada 25 ms e agenda no AudioContext todos os
 * cliques dos próximos 120 ms. O áudio sai com precisão de amostra; a interface é
 * avisada (via requestAnimationFrame) no instante em que cada clique é ouvido.
 *
 * Existe uma única instância (`metronome`), compartilhada pela página do
 * metrônomo e pelo player de progressões.
 */
import {
  getAudioContext,
  getMasterOutput,
  resumeAudio,
} from "@/lib/audio/audio-context"
import type {
  ClickSound,
  Subdivision,
  TimeSignature,
  TrainerSettings,
} from "@/stores/settings"

/** 0 = tempo comum, 1 = acento médio, 2 = acento forte */
export type BeatLevel = 0 | 1 | 2

export type EngineConfig = {
  bpm: number
  beatsPerBar: number
  accents: BeatLevel[]
  accentEnabled: boolean
  subdivision: Subdivision
  /** tocar o clique nas subdivisões (false = só emite os eventos, ex.: para a levada) */
  subClicks: boolean
  volume: number
  sound: ClickSound
  countInBars: number
  trainer: TrainerSettings
  /**
   * "o clique some": com N > 0, o clique toca N compassos e fica mudo nos N
   * seguintes (treino do tempo interno). 0 = desligado.
   */
  gapBars: number
}

export type TickEvent = {
  /** instante (no relógio do AudioContext) em que o clique soa */
  time: number
  /** compasso; negativo durante a contagem inicial */
  bar: number
  beat: number
  sub: number
  isCountIn: boolean
  /** tempos desde o fim da contagem (negativo durante a contagem) */
  absoluteBeat: number
  beatsPerBar: number
  bpm: number
  /** clique mudo neste compasso ("o clique some") */
  muted: boolean
}

type Listener<T> = (value: T) => void

const LOOKAHEAD = 0.12
const INTERVAL_MS = 25

export function timeSignatureInfo(ts: TimeSignature): {
  beatsPerBar: number
  accents: BeatLevel[]
} {
  switch (ts) {
    case "2/4":
      return { beatsPerBar: 2, accents: [2, 0] }
    case "3/4":
      return { beatsPerBar: 3, accents: [2, 0, 0] }
    case "6/8":
      return { beatsPerBar: 6, accents: [2, 0, 0, 1, 0, 0] }
    case "4/4":
    default:
      return { beatsPerBar: 4, accents: [2, 0, 0, 0] }
  }
}

/** O compasso `bar` (0 = primeiro depois da contagem) fica sem clique? */
export function isGapBar(bar: number, gapBars: number): boolean {
  if (gapBars <= 0 || bar < 0) return false
  return Math.floor(bar / gapBars) % 2 === 1
}

export type ClickLevel = "forte" | "medio" | "normal" | "sub"

const CLICK_VOLUME: Record<ClickLevel, number> = {
  forte: 1,
  medio: 0.78,
  normal: 0.62,
  sub: 0.3,
}
const BIP_FREQ: Record<ClickLevel, number> = {
  forte: 1760,
  medio: 1318.5,
  normal: 1046.5,
  sub: 784,
}
const WOOD_FREQ: Record<ClickLevel, number> = {
  forte: 1280,
  medio: 1050,
  normal: 900,
  sub: 720,
}

let noiseBuffer: AudioBuffer | null = null

function clickNoise(ctx: AudioContext) {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    const length = Math.floor(ctx.sampleRate * 0.05)
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
  }
  return noiseBuffer
}

/** Agenda um clique ("madeira" ou "bip") no instante `time`. Usado também pelo player do repertório. */
export function scheduleClick(
  ctx: AudioContext,
  out: AudioNode,
  time: number,
  level: ClickLevel,
  sound: ClickSound
) {
  const volume = CLICK_VOLUME[level]
  const env = ctx.createGain()
  env.connect(out)

  if (sound === "bip") {
    const osc = ctx.createOscillator()
    osc.type = "sine"
    osc.frequency.value = BIP_FREQ[level]
    env.gain.setValueAtTime(0, time)
    env.gain.linearRampToValueAtTime(volume, time + 0.001)
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.055)
    osc.connect(env)
    osc.start(time)
    osc.stop(time + 0.07)
    return
  }

  // "madeira": tom triangular com queda de altura + estalo de ruído filtrado
  const f = WOOD_FREQ[level]
  const osc = ctx.createOscillator()
  osc.type = "triangle"
  osc.frequency.setValueAtTime(f * 1.45, time)
  osc.frequency.exponentialRampToValueAtTime(f, time + 0.012)
  env.gain.setValueAtTime(0, time)
  env.gain.linearRampToValueAtTime(volume, time + 0.0015)
  env.gain.exponentialRampToValueAtTime(0.0001, time + 0.075)
  osc.connect(env)
  osc.start(time)
  osc.stop(time + 0.09)

  // parcial inarmônico de bloco de madeira: dá o "toc" definido
  const knock = ctx.createOscillator()
  knock.type = "sine"
  knock.frequency.value = f * 2.41
  const knockEnv = ctx.createGain()
  knockEnv.gain.setValueAtTime(0, time)
  knockEnv.gain.linearRampToValueAtTime(
    volume * (level === "forte" ? 0.42 : 0.3),
    time + 0.001
  )
  knockEnv.gain.exponentialRampToValueAtTime(
    0.0001,
    time + (level === "forte" ? 0.04 : 0.028)
  )
  knock.connect(knockEnv).connect(out)
  knock.start(time)
  knock.stop(time + 0.05)

  const noise = ctx.createBufferSource()
  noise.buffer = clickNoise(ctx)
  const band = ctx.createBiquadFilter()
  band.type = "bandpass"
  band.frequency.value = 2600
  band.Q.value = 1.4
  const noiseEnv = ctx.createGain()
  noiseEnv.gain.setValueAtTime(volume * 0.55, time)
  noiseEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.018)
  noise.connect(band).connect(noiseEnv).connect(out)
  noise.start(time)
  noise.stop(time + 0.03)
}

class MetronomeEngine {
  private config: EngineConfig = {
    bpm: 80,
    beatsPerBar: 4,
    accents: [2, 0, 0, 0],
    accentEnabled: true,
    subdivision: 1,
    subClicks: true,
    volume: 0.8,
    sound: "madeira",
    countInBars: 1,
    trainer: { enabled: false, step: 5, everyBars: 4, target: 120 },
    gapBars: 0,
  }

  private running = false
  private worker: Worker | null = null
  private fallbackTimer: ReturnType<typeof setInterval> | undefined
  private raf = 0
  private nextTime = 0
  private bar = 0
  private beat = 0
  private sub = 0
  private queue: TickEvent[] = []
  private output: GainNode | null = null

  private tickListeners = new Set<Listener<TickEvent>>()
  private scheduleListeners = new Set<Listener<TickEvent>>()
  private bpmListeners = new Set<Listener<number>>()
  private runningListeners = new Set<Listener<boolean>>()

  get isRunning() {
    return this.running
  }

  getConfig(): Readonly<EngineConfig> {
    return this.config
  }

  configure(patch: Partial<EngineConfig>) {
    this.config = { ...this.config, ...patch }
    if (patch.volume !== undefined && this.output) {
      this.output.gain.setTargetAtTime(
        patch.volume,
        getAudioContext().currentTime,
        0.01
      )
    }
    // se o compasso encolheu, evita ficar preso num tempo que não existe mais
    if (this.beat >= this.config.beatsPerBar) this.beat = 0
  }

  async start(patch?: Partial<EngineConfig>) {
    if (patch) this.configure(patch)
    const ctx = await resumeAudio()
    this.halt()
    this.ensureNodes(ctx)
    this.bar = -Math.max(0, this.config.countInBars)
    this.beat = 0
    this.sub = 0
    this.queue = []
    this.nextTime = ctx.currentTime + 0.1
    this.running = true
    this.startClock()
    this.raf = requestAnimationFrame(this.dispatch)
    this.runningListeners.forEach((l) => l(true))
  }

  stop() {
    if (!this.running) return
    this.halt()
    this.runningListeners.forEach((l) => l(false))
  }

  /** Disparado quando o clique é ouvido (para animar a interface). */
  onTick(listener: Listener<TickEvent>) {
    this.tickListeners.add(listener)
    return () => void this.tickListeners.delete(listener)
  }

  /** Disparado ~100 ms antes, no agendamento — para sincronizar outros sons no tempo exato. */
  onSchedule(listener: Listener<TickEvent>) {
    this.scheduleListeners.add(listener)
    return () => void this.scheduleListeners.delete(listener)
  }

  /** BPM alterado pelo próprio motor (treino de velocidade). */
  onBpmChange(listener: Listener<number>) {
    this.bpmListeners.add(listener)
    return () => void this.bpmListeners.delete(listener)
  }

  onRunningChange(listener: Listener<boolean>) {
    this.runningListeners.add(listener)
    return () => void this.runningListeners.delete(listener)
  }

  // ---------------------------------------------------------------- internos

  private halt() {
    this.running = false
    this.worker?.postMessage({ type: "stop" })
    clearInterval(this.fallbackTimer)
    cancelAnimationFrame(this.raf)
    this.queue = []
  }

  private startClock() {
    if (!this.worker) {
      try {
        this.worker = new Worker(
          new URL("./clock.worker.ts", import.meta.url),
          { type: "module" }
        )
        this.worker.onmessage = () => this.scheduler()
      } catch {
        this.worker = null
      }
    }
    if (this.worker) {
      this.worker.postMessage({ type: "start", interval: INTERVAL_MS })
    } else {
      this.fallbackTimer = setInterval(() => this.scheduler(), INTERVAL_MS)
    }
    this.scheduler()
  }

  private ensureNodes(ctx: AudioContext) {
    if (!this.output) {
      this.output = ctx.createGain()
      this.output.connect(getMasterOutput())
    }
    this.output.gain.value = this.config.volume
  }

  private scheduler() {
    if (!this.running) return
    const ctx = getAudioContext()
    // se o relógio atrasou demais (máquina travou), ressincroniza sem rajada de cliques
    if (this.nextTime < ctx.currentTime - 0.05)
      this.nextTime = ctx.currentTime + 0.02
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      this.scheduleCurrent(ctx)
      this.advance()
    }
  }

  private scheduleCurrent(ctx: AudioContext) {
    const { beatsPerBar, accents, accentEnabled, bpm, gapBars } = this.config
    const isCountIn = this.bar < 0
    const muted = !isCountIn && isGapBar(this.bar, gapBars)
    const event: TickEvent = {
      time: this.nextTime,
      bar: this.bar,
      beat: this.beat,
      sub: this.sub,
      isCountIn,
      absoluteBeat: this.bar * beatsPerBar + this.beat,
      beatsPerBar,
      bpm,
      muted,
    }

    let level: ClickLevel
    if (this.sub > 0) level = "sub"
    else if (!accentEnabled) level = "normal"
    else
      level =
        accents[this.beat] === 2
          ? "forte"
          : accents[this.beat] === 1
            ? "medio"
            : "normal"

    if (!muted && (level !== "sub" || this.config.subClicks))
      this.playClick(ctx, this.nextTime, level)
    this.scheduleListeners.forEach((l) => l(event))
    this.queue.push(event)
    if (this.queue.length > 64) this.queue.splice(0, this.queue.length - 64)
  }

  private advance() {
    const { bpm, subdivision, beatsPerBar } = this.config
    const subs = this.bar < 0 ? 1 : subdivision
    this.nextTime += 60 / bpm / subs
    this.sub++
    if (this.sub >= subs) {
      this.sub = 0
      this.beat++
      if (this.beat >= beatsPerBar) {
        this.beat = 0
        this.bar++
        this.onBarStart()
      }
    }
  }

  private onBarStart() {
    const { trainer, bpm } = this.config
    if (!trainer.enabled || this.bar <= 0) return
    if (this.bar % Math.max(1, trainer.everyBars) !== 0) return
    if (bpm >= trainer.target) return
    const next = Math.min(trainer.target, bpm + trainer.step)
    this.config = { ...this.config, bpm: next }
    this.bpmListeners.forEach((l) => l(next))
  }

  private playClick(ctx: AudioContext, time: number, level: ClickLevel) {
    scheduleClick(ctx, this.output!, time, level, this.config.sound)
  }

  private dispatch = () => {
    if (!this.running) return
    const ctx = getAudioContext()
    const heardNow = ctx.currentTime - (ctx.outputLatency || 0)
    while (this.queue.length && this.queue[0].time <= heardNow) {
      const event = this.queue.shift()!
      this.tickListeners.forEach((l) => l(event))
    }
    this.raf = requestAnimationFrame(this.dispatch)
  }
}

export const metronome = new MetronomeEngine()
