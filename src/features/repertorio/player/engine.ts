/**
 * Motor do player do repertório: toca a gravação (ou as faixas separadas), a
 * tablatura sintetizada e o clique no MESMO relógio (o do AudioContext), então
 * a tab anda junto com a música, inclusive em loop e em outra velocidade.
 *
 * Tempo da música ("t") = segundos da gravação. A tab é convertida para "t"
 * pelo relógio da música (model.ts → makeClock), que usa os pontos de
 * sincronia. Sem gravação, "t" é só o andamento escrito.
 *
 * Velocidade: a gravação acelera/desacelera pelo playbackRate e o SoundTouch
 * (AudioWorklet) corrige o tom — e ainda transpõe, quando pedido. Com
 * velocidade 100% e sem transpor, o som vai direto (sem latência extra).
 *
 * YouTube: o vídeo é o relógio mestre; o motor lê a posição dele e se
 * realinha quando a diferença passa de 80 ms.
 */
import { getAudioContext, getMasterOutput, resumeAudio } from "@/lib/audio/audio-context"
import { scheduleClick, type ClickLevel, type TickEvent } from "@/features/metronome/engine"
import type { ClickSound } from "@/stores/settings"

import {
  buildTimeline,
  makeClock,
  type Beat,
  type Song,
  type SongClock,
  type StemId,
  type Timeline,
} from "../model"
import { chokeAll, scheduleBeat } from "./synth"
import { nearestRate, YT_PLAYING, type YTPlayer } from "./youtube"

const LOOKAHEAD = 0.15
const INTERVAL_MS = 25

export type Mix = {
  /** volume da gravação (0–1) */
  music: number
  /** tocar as faixas separadas em vez da gravação original */
  useStems: boolean
  stems: Partial<Record<StemId, { volume: number; mute: boolean; solo: boolean }>>
  synth: number
  synthOn: boolean
  click: number
  clickOn: boolean
  clickSound: ClickSound
  distorted: boolean
}

export type PlayOptions = {
  /** velocidade (1 = original) */
  rate: number
  /** semitons de transposição da gravação (e do som da tab) */
  semitones: number
  /** compassos de contagem antes de começar */
  countIn: number
}

export type LoopRange = { from: number; to: number } | null

type Listener = () => void

type FlatBeat = { m: number; i: number; q: number; len: number; beat: Beat; prev: Beat | null }

type ClickEvent = { q: number; level: ClickLevel; m: number; k: number; beatsPerBar: number; bpm: number }

let soundTouchReady: Promise<boolean> | null = null

/** Registra o processador do SoundTouch uma vez; false se o navegador não suportar. */
function ensureSoundTouch(ctx: AudioContext): Promise<boolean> {
  if (!soundTouchReady) {
    soundTouchReady = (async () => {
      try {
        const [{ SoundTouchNode }, { default: url }] = await Promise.all([
          import("@soundtouchjs/audio-worklet"),
          import("@soundtouchjs/audio-worklet/processor?url"),
        ])
        await SoundTouchNode.register(ctx, url)
        return true
      } catch {
        soundTouchReady = null
        return false
      }
    })()
  }
  return soundTouchReady
}

type SoundTouch = AudioNode & {
  pitch: AudioParam
  pitchSemitones: AudioParam
  playbackRate: AudioParam
}

async function createSoundTouch(ctx: AudioContext): Promise<SoundTouch | null> {
  if (!(await ensureSoundTouch(ctx))) return null
  const { SoundTouchNode } = await import("@soundtouchjs/audio-worklet")
  return new SoundTouchNode({ context: ctx }) as unknown as SoundTouch
}

export class SongPlayer {
  private song: Song | null = null
  private timeline: Timeline = { measures: [], totalQ: 0, totalSec: 0 }
  private clock: SongClock = makeClock(this.timeline)
  private beats: FlatBeat[] = []
  private clicks: ClickEvent[] = []

  private buffers: { original?: AudioBuffer; stems: Partial<Record<StemId, AudioBuffer>> } = { stems: {} }
  private youtube: YTPlayer | null = null

  private mix: Mix = {
    music: 0.9,
    useStems: false,
    stems: {},
    synth: 0.7,
    synthOn: true,
    click: 0.6,
    clickOn: false,
    clickSound: "madeira",
    distorted: false,
  }
  private opts: PlayOptions = { rate: 1, semitones: 0, countIn: 0 }
  private loop: LoopRange = null

  // estado de execução
  private playing = false
  private ctx0 = 0
  private t0 = 0
  private scheduledT = 0
  private startedAtCtx = 0
  private nextBeat = 0
  private nextClick = 0
  private sources: AudioBufferSourceNode[] = []
  private musicBus: GainNode | null = null
  private stemGains = new Map<StemId | "original", GainNode>()
  private clickBus: GainNode | null = null
  private soundTouch: SoundTouch | null = null
  private worker: Worker | null = null
  private timer: ReturnType<typeof setInterval> | undefined
  private raf = 0
  private tickQueue: TickEvent[] = []
  private pausedQ = 0
  private session = 0

  private listeners = new Set<Listener>()
  onTick: ((tick: TickEvent) => void) | null = null
  onStop: (() => void) | null = null

  // ------------------------------------------------------------ dados

  setSong(song: Song) {
    this.song = song
    this.timeline = buildTimeline(song)
    this.clock = makeClock(this.timeline, song.sync)
    this.beats = []
    for (const m of this.timeline.measures) {
      const measure = song.measures[m.index]
      m.beats.forEach((b) => {
        const prev = this.beats.length ? this.beats[this.beats.length - 1].beat : null
        this.beats.push({ m: m.index, i: b.i, q: b.q, len: b.len, beat: measure.beats[b.i], prev })
      })
    }
    this.clicks = []
    for (const m of this.timeline.measures) {
      const unit = 4 / m.ts[1]
      const count = Math.round(m.len / unit)
      for (let k = 0; k < count; k++) {
        const compound = m.ts[1] === 8 && m.ts[0] % 3 === 0 && m.ts[0] > 3
        const level: ClickLevel = k === 0 ? "forte" : compound && k % 3 === 0 ? "medio" : compound ? "sub" : "normal"
        this.clicks.push({ q: m.q + k * unit, level, m: m.index, k, beatsPerBar: count, bpm: m.bpm })
      }
    }
    if (this.playing) this.realignPointers(this.songT(getAudioContext().currentTime))
    this.emit()
  }

  getTimeline() {
    return this.timeline
  }

  getClock() {
    return this.clock
  }

  setBuffers(buffers: { original?: AudioBuffer; stems?: Partial<Record<StemId, AudioBuffer>> }) {
    this.buffers = { original: buffers.original, stems: buffers.stems ?? {} }
    if (this.playing) this.restart()
  }

  setYouTube(player: YTPlayer | null) {
    if (this.youtube && this.youtube !== player && this.playing) this.stop()
    this.youtube = player
  }

  hasMusic() {
    return Boolean(this.buffers.original || Object.keys(this.buffers.stems).length || this.youtube)
  }

  /** Duração total: a maior entre a gravação e a tab. */
  duration() {
    const tab = this.clock.timeAt(this.timeline.totalQ)
    const music = this.youtube?.getDuration() ?? this.buffers.original?.duration ?? 0
    return Math.max(tab, music)
  }

  setMix(mix: Partial<Mix>) {
    const before = this.mix
    this.mix = { ...this.mix, ...mix }
    if (!this.playing) return
    const ctx = getAudioContext()
    if (before.useStems !== this.mix.useStems) return this.restart()
    this.applyGains(ctx)
    if (this.clickBus) this.clickBus.gain.setTargetAtTime(this.mix.clickOn ? this.mix.click : 0, ctx.currentTime, 0.02)
  }

  getMix(): Mix {
    return this.mix
  }

  setOptions(opts: Partial<PlayOptions>) {
    const before = this.opts
    this.opts = { ...this.opts, ...opts }
    if (!this.playing) return
    if (before.rate !== this.opts.rate || before.semitones !== this.opts.semitones) this.restart()
  }

  setLoop(loop: LoopRange) {
    this.loop = loop && loop.to >= loop.from ? loop : null
    if (this.playing && this.loop) {
      // se o cursor está fora do loop, pula para o começo dele
      const q = this.positionQ()
      const [qa, qb] = this.loopQ()!
      if (q < qa - 1e-6 || q >= qb) this.seekQ(qa)
    }
    this.emit()
  }

  getLoop() {
    return this.loop
  }

  isPlaying() {
    return this.playing
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit() {
    this.listeners.forEach((l) => l())
  }

  // ------------------------------------------------------------ relógio

  private songT(ctxTime: number) {
    return this.t0 + (ctxTime - this.ctx0) * this.effectiveRate()
  }

  private ctxOf(t: number) {
    return this.ctx0 + (t - this.t0) / this.effectiveRate()
  }

  private effectiveRate() {
    return this.youtube ? this.youtubeRate() : this.opts.rate
  }

  private youtubeRate() {
    if (!this.youtube) return this.opts.rate
    return nearestRate(this.opts.rate, this.youtube.getAvailablePlaybackRates())
  }

  private loopQ(): [number, number] | null {
    if (!this.loop) return null
    const list = this.timeline.measures
    if (!list.length) return null
    const from = list[Math.min(this.loop.from, list.length - 1)]
    const to = list[Math.min(this.loop.to, list.length - 1)]
    return [from.q, to.q + to.len]
  }

  /** Posição atual na tab (semínimas), já descontando a latência da saída. */
  positionQ(): number {
    if (!this.playing) return this.pausedQ
    const ctx = getAudioContext()
    const heard = ctx.currentTime - (ctx.outputLatency || 0)
    // durante a contagem, fica parado no ponto de partida
    if (heard < this.startedAtCtx) return this.pausedQ
    return this.clock.qAt(this.songT(heard))
  }

  /** Segundos da gravação agora (sem passar pela tab; serve para marcar a sincronia). */
  audioTime(): number {
    if (!this.playing) return this.clock.timeAt(this.pausedQ)
    const ctx = getAudioContext()
    return this.songT(ctx.currentTime - (ctx.outputLatency || 0))
  }

  /** Leva a música para o segundo `t` da gravação. */
  seekT(t: number) {
    this.seekQ(this.clock.qAt(Math.max(0, t)))
  }

  // ------------------------------------------------------------ tocar

  async play(fromQ = this.pausedQ) {
    const ctx = await resumeAudio()
    if (!this.song) return
    if (this.playing) this.halt(false)
    const session = ++this.session
    const loop = this.loopQ()
    let q = fromQ
    if (loop && (q < loop[0] - 1e-6 || q >= loop[1])) q = loop[0]
    if (q >= this.timeline.totalQ && !this.hasMusic()) q = 0
    this.pausedQ = q

    // o SoundTouch só entra quando precisa (velocidade ≠ 100% ou transposição)
    const needsST = !this.youtube && (this.opts.rate !== 1 || this.opts.semitones !== 0)
    if (needsST && !this.soundTouch) this.soundTouch = await createSoundTouch(ctx)
    if (session !== this.session) return

    this.ensureBuses(ctx)
    const rate = this.effectiveRate()
    const startT = this.clock.timeAt(q)

    // contagem: alguns compassos de clique antes, com a música já rodando (pré-rolagem)
    const m = this.timeline.measures[Math.min(this.measureAt(q), this.timeline.measures.length - 1)]
    const unitSec = m ? (this.clock.timeAt(m.q + 4 / m.ts[1]) - this.clock.timeAt(m.q)) / rate : 0.5
    const countBeats = m ? this.opts.countIn * Math.round(m.len / (4 / m.ts[1])) : 0
    const lead = 0.06
    const begin = ctx.currentTime + lead
    const countDur = countBeats * unitSec
    this.startedAtCtx = begin + countDur

    this.ctx0 = this.startedAtCtx
    this.t0 = startT
    this.playing = true

    if (this.youtube) {
      // o vídeo não agenda no relógio do áudio: pula para o ponto e toca já
      this.youtube.setPlaybackRate(rate)
      this.youtube.seekTo(Math.max(0, startT - countDur * rate), true)
      this.youtube.playVideo()
      this.ctx0 = begin
      this.t0 = startT - countDur * rate
    } else {
      this.startMusic(ctx, begin, startT - countDur * rate)
    }

    for (let k = 0; k < countBeats; k++) {
      const at = begin + k * unitSec
      const level: ClickLevel = k % Math.max(1, countBeats / Math.max(1, this.opts.countIn)) === 0 ? "forte" : "normal"
      scheduleClick(ctx, this.countInBus(ctx), at, level, this.mix.clickSound)
      this.tickQueue.push(this.tickEvent(at, -1, k, countBeats, m?.bpm ?? 90, true))
    }

    this.realignPointers(startT)
    this.startClock()
    this.raf = requestAnimationFrame(this.dispatch)
    this.emit()
  }

  stop() {
    if (!this.playing) return
    this.pausedQ = Math.max(this.minQ(), this.positionQ())
    this.halt(true)
  }

  /** Para e volta o cursor para `q` (ex.: início do loop ou da seção). */
  stopAt(q: number) {
    this.stop()
    this.pausedQ = Math.max(0, q)
    this.emit()
  }

  /** Começo possível: o início da gravação (pode vir antes do compasso 1) ou o da tab. */
  private minQ() {
    return this.hasMusic() ? Math.min(0, this.clock.qAt(0)) : 0
  }

  seekQ(q: number) {
    const target = Math.max(this.minQ(), q)
    if (!this.playing) {
      this.pausedQ = target
      this.emit()
      return
    }
    const countIn = this.opts.countIn
    this.opts.countIn = 0
    void this.play(target).finally(() => (this.opts.countIn = countIn))
  }

  private restart() {
    const q = this.positionQ()
    const countIn = this.opts.countIn
    this.opts.countIn = 0
    void this.play(q).finally(() => (this.opts.countIn = countIn))
  }

  private halt(notify: boolean) {
    const ctx = getAudioContext()
    this.playing = false
    this.session++
    clearInterval(this.timer)
    this.timer = undefined
    this.worker?.postMessage({ type: "stop" })
    cancelAnimationFrame(this.raf)
    this.tickQueue = []
    this.stopMusic(ctx.currentTime)
    if (this.youtube) this.youtube.pauseVideo()
    chokeAll(ctx.currentTime)
    // cliques já agendados: corta o barramento e cria outro na próxima vez
    if (this.clickBus) {
      this.clickBus.gain.cancelScheduledValues(ctx.currentTime)
      this.clickBus.gain.setValueAtTime(0, ctx.currentTime)
      this.clickBus.disconnect()
      this.clickBus = null
    }
    this.countBus?.disconnect()
    this.countBus = null
    if (notify) {
      this.onStop?.()
      this.emit()
    }
  }

  private measureAt(q: number) {
    const list = this.timeline.measures
    let lo = 0
    let hi = list.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (list[mid].q <= q + 1e-6) lo = mid
      else hi = mid - 1
    }
    return Math.max(0, lo)
  }

  private realignPointers(t: number) {
    this.scheduledT = t
    const q = this.clock.qAt(t)
    this.nextBeat = lowerBound(this.beats, q)
    this.nextClick = lowerBound(this.clicks, q)
  }

  private ensureBuses(ctx: AudioContext) {
    if (!this.musicBus) {
      this.musicBus = ctx.createGain()
      this.musicBus.connect(getMasterOutput())
    }
    if (this.soundTouch && !this.soundTouchConnected) {
      this.soundTouch.connect(this.musicBus)
      this.soundTouchConnected = true
    }
    if (!this.clickBus) {
      this.clickBus = ctx.createGain()
      this.clickBus.connect(getMasterOutput())
    }
    this.clickBus.gain.value = this.mix.clickOn ? this.mix.click : 0
    this.applyGains(ctx)
  }
  private soundTouchConnected = false

  /** Barramento da contagem: sempre audível, mesmo com o clique desligado durante a música. */
  private countInBus(ctx: AudioContext): AudioNode {
    if (!this.countBus) {
      this.countBus = ctx.createGain()
      this.countBus.gain.value = Math.max(0.5, this.mix.click)
      this.countBus.connect(getMasterOutput())
    }
    return this.countBus
  }
  private countBus: GainNode | null = null

  private applyGains(ctx: AudioContext) {
    const now = ctx.currentTime
    this.musicBus?.gain.setTargetAtTime(this.mix.music, now, 0.02)
    const anySolo = Object.values(this.mix.stems).some((s) => s?.solo)
    for (const [key, gain] of this.stemGains) {
      if (key === "original") {
        gain.gain.setTargetAtTime(1, now, 0.02)
        continue
      }
      const s = this.mix.stems[key] ?? { volume: 1, mute: false, solo: false }
      const on = anySolo ? s.solo : !s.mute
      gain.gain.setTargetAtTime(on ? s.volume : 0, now, 0.02)
    }
    if (this.youtube) this.youtube.setVolume(Math.round(this.mix.music * 100))
  }

  private startMusic(ctx: AudioContext, at: number, offsetT: number) {
    this.stopMusic(at)
    const rate = this.opts.rate
    const st = this.opts.rate !== 1 || this.opts.semitones !== 0 ? this.soundTouch : null
    if (st) {
      st.playbackRate.value = rate
      st.pitchSemitones.value = this.opts.semitones
    }
    const target: AudioNode = st ?? this.musicBus!
    const stems = this.mix.useStems ? (Object.entries(this.buffers.stems) as [StemId, AudioBuffer][]) : []
    const list: [StemId | "original", AudioBuffer][] =
      stems.length > 0 ? stems : this.buffers.original ? [["original", this.buffers.original]] : []
    for (const [key, buffer] of list) {
      let gain = this.stemGains.get(key)
      if (!gain) {
        gain = ctx.createGain()
        this.stemGains.set(key, gain)
      }
      gain.disconnect()
      gain.connect(target)
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = rate
      source.connect(gain)
      // antes do começo da gravação (contagem/sincronia negativa), espera até t = 0
      const when = offsetT < 0 ? at - offsetT / rate : at
      const offset = Math.max(0, offsetT)
      if (offset < buffer.duration) source.start(when, offset)
      this.sources.push(source)
    }
    this.applyGains(ctx)
  }

  private stopMusic(at: number) {
    for (const s of this.sources) {
      try {
        s.stop(at)
      } catch {
        // ainda não começou ou já parou
      }
    }
    this.sources = []
  }

  private startClock() {
    if (!this.worker) {
      try {
        this.worker = new Worker(new URL("../../metronome/clock.worker.ts", import.meta.url), { type: "module" })
        this.worker.onmessage = () => this.scheduler()
      } catch {
        this.worker = null
      }
    }
    if (this.worker) this.worker.postMessage({ type: "start", interval: INTERVAL_MS })
    else this.timer = setInterval(() => this.scheduler(), INTERVAL_MS)
    this.scheduler()
  }

  private followYouTube(ctx: AudioContext) {
    const yt = this.youtube
    if (!yt || yt.getPlayerState() !== YT_PLAYING) return
    const real = yt.getCurrentTime()
    const predicted = this.songT(ctx.currentTime)
    if (Math.abs(real - predicted) > 0.08) {
      this.ctx0 = ctx.currentTime
      this.t0 = real
      if (Math.abs(real - predicted) > 0.5) this.realignPointers(real)
    }
  }

  private scheduler() {
    if (!this.playing || !this.song) return
    const ctx = getAudioContext()
    if (this.youtube) this.followYouTube(ctx)
    const horizon = this.songT(ctx.currentTime + LOOKAHEAD)
    const loop = this.loopQ()
    const loopEndT = loop ? this.clock.timeAt(loop[1]) : Infinity
    const end = this.duration()

    let guard = 0
    while (this.scheduledT < horizon && guard++ < 8) {
      const until = Math.min(horizon, loopEndT)
      this.scheduleRange(ctx, until)
      if (until >= loopEndT && loop) {
        // volta para o começo do loop exatamente no fim dele
        const jumpCtx = this.ctxOf(loopEndT)
        const startT = this.clock.timeAt(loop[0])
        chokeAll(jumpCtx)
        this.ctx0 = jumpCtx
        this.t0 = startT
        if (this.youtube) {
          const delay = Math.max(0, (jumpCtx - ctx.currentTime) * 1000)
          const yt = this.youtube
          setTimeout(() => yt.seekTo(startT, true), delay)
        } else {
          this.startMusic(ctx, jumpCtx, startT)
        }
        this.realignPointers(startT)
        continue
      }
      break
    }

    if (!loop && this.songT(ctx.currentTime) > end + 0.3) {
      this.pausedQ = 0
      this.halt(true)
    }
  }

  /** Agenda notas e cliques entre a última posição agendada e `untilT`. */
  private scheduleRange(ctx: AudioContext, untilT: number) {
    const song = this.song!
    const untilQ = this.clock.qAt(untilT)
    const synth = {
      tuning: song.tuning,
      capo: song.capo,
      transpose: this.opts.semitones,
      volume: this.mix.synth,
      distorted: this.mix.distorted,
    }
    while (this.nextBeat < this.beats.length && this.beats[this.nextBeat].q < untilQ - 1e-9) {
      const b = this.beats[this.nextBeat++]
      const t = this.clock.timeAt(b.q)
      if (t < this.scheduledT - 1e-6) continue
      const when = this.ctxOf(t)
      if (when < ctx.currentTime - 0.02) continue
      if (this.mix.synthOn && this.mix.synth > 0) {
        const dur = (this.clock.timeAt(b.q + b.len) - t) / this.effectiveRate()
        scheduleBeat(ctx, b.beat, b.prev, when, dur, synth)
      }
    }
    while (this.nextClick < this.clicks.length && this.clicks[this.nextClick].q < untilQ - 1e-9) {
      const c = this.clicks[this.nextClick++]
      const t = this.clock.timeAt(c.q)
      if (t < this.scheduledT - 1e-6) continue
      const when = this.ctxOf(t)
      if (when < ctx.currentTime - 0.02) continue
      if (this.mix.clickOn && this.clickBus) scheduleClick(ctx, this.clickBus, when, c.level, this.mix.clickSound)
      if (c.level !== "sub") this.tickQueue.push(this.tickEvent(when, c.m, c.k, c.beatsPerBar, c.bpm, false))
    }
    this.scheduledT = untilT
  }

  private tickEvent(time: number, bar: number, beat: number, beatsPerBar: number, bpm: number, isCountIn: boolean): TickEvent {
    return {
      time,
      bar,
      beat,
      sub: 0,
      isCountIn,
      absoluteBeat: bar * beatsPerBar + beat,
      beatsPerBar,
      bpm: Math.round(bpm * this.opts.rate),
      muted: false,
    }
  }

  /** Avisa a interface (luz da válvula) no instante em que cada tempo é ouvido. */
  private dispatch = () => {
    if (!this.playing) return
    const ctx = getAudioContext()
    const heard = ctx.currentTime - (ctx.outputLatency || 0)
    this.tickQueue.sort((a, b) => a.time - b.time)
    while (this.tickQueue.length && this.tickQueue[0].time <= heard) {
      const tick = this.tickQueue.shift()!
      this.onTick?.(tick)
    }
    if (this.tickQueue.length > 128) this.tickQueue.splice(0, this.tickQueue.length - 128)
    this.raf = requestAnimationFrame(this.dispatch)
  }
}

function lowerBound<T extends { q: number }>(list: T[], q: number) {
  let lo = 0
  let hi = list.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (list[mid].q < q - 1e-9) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** Instância única: um player por vez (o transporte global garante). */
export const songPlayer = new SongPlayer()
