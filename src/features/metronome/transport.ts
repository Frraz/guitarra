/**
 * Ponte entre o motor do metrônomo e o React:
 *  - estado de execução (tocando, dono, último tempo ouvido) num store zustand;
 *  - sincronização automática das preferências com o motor enquanto toca.
 */
import { create } from "zustand"

import { useSettings, type Subdivision } from "@/stores/settings"

import {
  metronome,
  timeSignatureInfo,
  type EngineConfig,
  type TickEvent,
} from "./engine"

/**
 * "progression" = player de progressões; "solo" = player de exercícios de solo;
 * "repertorio" = player do repertório (motor próprio, ver registerExternalPlayer)
 */
export type TransportOwner = "metronome" | "progression" | "solo" | "repertorio"

/** Exercício aberto num player: define BPM salvo, meta, compasso e subdivisão. */
export type ProgressionContext = {
  id: string
  /** nome mostrado no "tocando agora" do menu */
  title?: string
  defaultBpm: number
  subdivision: Subdivision
  /** tempos por compasso (4/4 = 4, 3/4 = 3, 6/8 = 2 tempos de três colcheias) */
  beatsPerBar?: number
  accents?: (0 | 1 | 2)[]
  /** meta de BPM (onde o "subir sozinho" para) */
  goal?: number
  /** compassos de uma volta do exercício */
  barsPerLoop?: number
}

type RuntimeState = {
  playing: boolean
  owner: TransportOwner | null
  tick: TickEvent | null
  progression: ProgressionContext | null
}

export const useTransport = create<RuntimeState>(() => ({
  playing: false,
  owner: null,
  tick: null,
  progression: null,
}))

type Settings = ReturnType<typeof useSettings.getState>

export function metronomeConfig(s: Settings): Partial<EngineConfig> {
  const { beatsPerBar, accents } = timeSignatureInfo(s.timeSignature)
  return {
    bpm: s.bpm,
    beatsPerBar,
    accents,
    accentEnabled: s.accent,
    subdivision: s.subdivision,
    subClicks: true,
    volume: s.volume,
    sound: s.sound,
    countInBars: s.countInBars,
    trainer: s.trainer,
    gapBars: 0,
  }
}

/** Compassos com clique e sem clique no "o clique some". */
export const GAP_BARS = 2

export function progressionBpm(
  s: Settings,
  ctx: Pick<ProgressionContext, "id" | "defaultBpm">
) {
  return s.progressionBpms[ctx.id] ?? ctx.defaultBpm
}

/**
 * O compasso e a subdivisão seguem a levada da progressão, mas sem clique
 * extra (os eventos servem só para tocar a levada no tempo certo).
 * Com "subir sozinho", o BPM sobe a cada tantas voltas até a meta.
 */
export function progressionConfig(
  s: Settings,
  ctx: ProgressionContext | null
): Partial<EngineConfig> {
  const auto = s.autoSpeed
  const bpm = ctx ? progressionBpm(s, ctx) : 60
  const trainer =
    auto.enabled && ctx?.goal && bpm < ctx.goal
      ? {
          enabled: true,
          step: auto.step,
          everyBars: Math.max(1, auto.everyLoops * (ctx.barsPerLoop ?? 4)),
          target: ctx.goal,
        }
      : { ...s.trainer, enabled: false }
  return {
    bpm,
    beatsPerBar: ctx?.beatsPerBar ?? 4,
    accents: ctx?.accents ?? [2, 0, 0, 0],
    accentEnabled: s.accent,
    subdivision: ctx?.subdivision ?? 1,
    subClicks: false,
    volume: s.volume,
    sound: s.sound,
    countInBars: s.countInBars,
    trainer,
    gapBars: s.gapClick ? GAP_BARS : 0,
  }
}

function configFor(owner: TransportOwner, s: Settings) {
  return owner === "metronome"
    ? metronomeConfig(s)
    : progressionConfig(s, useTransport.getState().progression)
}

/** O player avisa qual progressão está aberta (null ao sair). */
export function setProgressionContext(ctx: ProgressionContext | null) {
  useTransport.setState({ progression: ctx })
  const { playing, owner } = useTransport.getState()
  if (playing && owner === "progression")
    metronome.configure(configFor("progression", useSettings.getState()))
}

metronome.onTick((tick) => {
  if (!externals.has(useTransport.getState().owner ?? "metronome")) useTransport.setState({ tick })
})

metronome.onRunningChange((playing) => {
  if (playing) useTransport.setState({ playing })
  else if (!externals.has(useTransport.getState().owner ?? "metronome"))
    useTransport.setState({ playing: false, owner: null, tick: null })
})

metronome.onBpmChange((bpm) => {
  const { owner, progression } = useTransport.getState()
  if (owner === "metronome") useSettings.getState().setBpm(bpm)
  // "subir sozinho" nos players: o BPM novo fica salvo no exercício
  else if (owner && progression)
    useSettings.getState().setProgressionBpm(progression.id, bpm)
})

useSettings.subscribe((s) => {
  const { playing, owner } = useTransport.getState()
  if (playing && owner && !externals.has(owner)) metronome.configure(configFor(owner, s))
})

/**
 * Players com motor próprio (o repertório toca gravação + tab + clique no
 * mesmo relógio). Eles avisam quando começam, cada tempo e quando param; o
 * transporte garante que só uma coisa toca por vez.
 */
type ExternalPlayer = { stop: () => void }
const externals = new Map<TransportOwner, ExternalPlayer>()

export function registerExternalPlayer(owner: TransportOwner, player: ExternalPlayer) {
  externals.set(owner, player)
}

function stopExternal() {
  const { playing, owner } = useTransport.getState()
  if (playing && owner) externals.get(owner)?.stop()
}

/** O player externo começou a tocar: para o que estiver tocando e assume o transporte. */
export function externalStarted(owner: TransportOwner, ctx: ProgressionContext) {
  const current = useTransport.getState().owner
  if (current && current !== owner) {
    if (externals.has(current)) stopExternal()
    else metronome.stop()
  }
  useTransport.setState({ playing: true, owner, tick: null, progression: ctx })
}

export function externalTick(owner: TransportOwner, tick: TickEvent) {
  if (useTransport.getState().owner === owner) useTransport.setState({ tick })
}

export function externalStopped(owner: TransportOwner) {
  if (useTransport.getState().owner !== owner) return
  useTransport.setState({ playing: false, owner: null, tick: null })
}

export async function startTransport(owner: TransportOwner) {
  if (externals.has(useTransport.getState().owner ?? "metronome")) stopExternal()
  useTransport.setState({ owner, tick: null })
  await metronome.start(configFor(owner, useSettings.getState()))
}

export function stopTransport(owner?: TransportOwner) {
  const current = useTransport.getState().owner
  if (owner && current !== owner) return
  if (current && externals.has(current)) stopExternal()
  else metronome.stop()
}

export function toggleTransport(owner: TransportOwner) {
  const { playing, owner: current } = useTransport.getState()
  if (playing && current === owner) stopTransport()
  else void startTransport(owner)
}
