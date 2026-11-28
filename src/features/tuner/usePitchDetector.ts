import { useCallback, useEffect, useRef, useState } from "react"

import { resumeAudio } from "@/lib/audio/audio-context"
import type { InputChannel, Sensitivity } from "@/stores/settings"

import { createPitchAnalyzer, peak, pickChannel, PitchTracker, rms, toDecibels, type ChannelPick } from "./pitch"

const WINDOW = 4096
/** por quanto tempo a última nota continua na tela depois que o som some */
const HOLD_MS = 1400
/** a interface React é atualizada a ~20 Hz; o ponteiro lê o valor direto, a cada quadro */
const UI_INTERVAL_MS = 50
/** sinal que nunca passa disso durante uns segundos = "muito baixo" */
const LOW_SIGNAL_DB = -50
const LOW_SIGNAL_MS = 4000

const GATE_DB: Record<Sensitivity, number> = { baixa: -38, media: -48, alta: -60 }
const CLARITY: Record<Sensitivity, number> = { baixa: 0.9, media: 0.85, alta: 0.78 }

export type DetectorStatus = "idle" | "starting" | "listening" | "error"

export type DetectorState = {
  status: DetectorStatus
  error: string | null
  /** frequência suavizada da nota atual (Hz), ou null se não há nota */
  frequency: number | null
  /** true enquanto o som está soando agora (false = exibindo a última leitura) */
  live: boolean
  /** nível de entrada (depois do ganho), 0..1 */
  level: number
  /** a entrada chegou no máximo (a interface está saturando) */
  clipping: boolean
  /** sinal fraco demais há alguns segundos */
  lowSignal: boolean
  /** canal em uso: 0 = esquerdo, 1 = direito (null se a entrada é mono) */
  channel: ChannelPick | null
  /** nome da entrada que está sendo ouvida */
  deviceLabel: string
  /** a entrada escolhida não foi encontrada e o app usou a padrão */
  fellBack: boolean
}

export type DetectorOptions = {
  sensitivity: Sensitivity
  deviceId: string
  channel: InputChannel
  gainDb: number
}

const IDLE: DetectorState = {
  status: "idle",
  error: null,
  frequency: null,
  live: false,
  level: 0,
  clipping: false,
  lowSignal: false,
  channel: null,
  deviceLabel: "",
  fellBack: false,
}

function describeError(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return "O navegador bloqueou o microfone. Clique no ícone de cadeado ao lado do endereço, permita o microfone e tente de novo."
    }
    if (error.name === "NotFoundError" || error.name === "OverconstrainedError") {
      return "Nenhuma entrada de áudio encontrada. Conecte o microfone ou a interface da guitarra (veja as dicas abaixo) e tente de novo."
    }
    if (error.name === "NotReadableError") {
      return "A entrada de áudio está sendo usada por outro programa ou o sistema não conseguiu abri-la. Feche outros programas de áudio, reconecte o cabo USB e tente de novo."
    }
  }
  return "Não foi possível acessar a entrada de áudio."
}

/** Pede a entrada escolhida; se ela sumiu, cai para a padrão do sistema. */
async function openStream(deviceId: string): Promise<{ stream: MediaStream; fellBack: boolean }> {
  const base: MediaTrackConstraints = {
    // filtros de voz atrapalham a leitura de notas: desligados
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    // pede estéreo quando existe, para poder escolher o canal da guitarra
    channelCount: { ideal: 2 },
  }
  if (deviceId) {
    try {
      return { stream: await navigator.mediaDevices.getUserMedia({ audio: { ...base, deviceId: { exact: deviceId } } }), fellBack: false }
    } catch (error) {
      if (!(error instanceof DOMException) || (error.name !== "OverconstrainedError" && error.name !== "NotFoundError")) {
        throw error
      }
    }
  }
  try {
    return { stream: await navigator.mediaDevices.getUserMedia({ audio: base }), fellBack: Boolean(deviceId) }
  } catch (error) {
    // último recurso: sem nenhuma exigência (alguns drivers recusam as opções acima)
    if (error instanceof DOMException && error.name === "OverconstrainedError") {
      return { stream: await navigator.mediaDevices.getUserMedia({ audio: true }), fellBack: Boolean(deviceId) }
    }
    throw error
  }
}

type Resources = {
  stream: MediaStream
  nodes: AudioNode[]
  gain: GainNode
  raf: number
}

/**
 * Lê a altura do som da entrada de áudio.
 * `frequencyRef` é atualizado a cada quadro (para animações), o estado React
 * só ~20 vezes por segundo.
 */
export function usePitchDetector({ sensitivity, deviceId, channel, gainDb }: DetectorOptions) {
  const [state, setState] = useState<DetectorState>(IDLE)
  const frequencyRef = useRef<number | null>(null)
  const liveRef = useRef(false)

  const resources = useRef<Resources | null>(null)
  const optionsRef = useRef({ sensitivity, channel, gainDb })
  const mounted = useRef(true)

  useEffect(() => {
    optionsRef.current = { sensitivity, channel, gainDb }
    const r = resources.current
    if (r) r.gain.gain.setTargetAtTime(10 ** (gainDb / 20), r.gain.context.currentTime, 0.02)
  }, [sensitivity, channel, gainDb])

  const release = useCallback(() => {
    const r = resources.current
    if (!r) return
    cancelAnimationFrame(r.raf)
    r.stream.getTracks().forEach((t) => t.stop())
    r.nodes.forEach((n) => n.disconnect())
    resources.current = null
    frequencyRef.current = null
    liveRef.current = false
  }, [])

  const stop = useCallback(() => {
    release()
    setState(IDLE)
  }, [release])

  const start = useCallback(
    async (requestedDevice = deviceId) => {
      release()
      setState((s) => ({ ...s, status: "starting", error: null }))
      try {
        const ctx = await resumeAudio()
        const { stream, fellBack } = await openStream(requestedDevice)
        if (!mounted.current) {
          // saiu da página enquanto o navegador pedia permissão
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const track = stream.getAudioTracks()[0]
        const deviceLabel = track?.label ?? ""
        // nem todo navegador informa os canais: o direito "existe" quando aparece sinal nele
        let stereo = (track?.getSettings().channelCount ?? 1) > 1

        const source = ctx.createMediaStreamSource(stream)
        const highpass = ctx.createBiquadFilter()
        highpass.type = "highpass"
        highpass.frequency.value = 35
        const lowpass = ctx.createBiquadFilter()
        lowpass.type = "lowpass"
        lowpass.frequency.value = 1500
        const gain = ctx.createGain()
        gain.gain.value = 10 ** (optionsRef.current.gainDb / 20)
        const splitter = ctx.createChannelSplitter(2)
        const analysers = [ctx.createAnalyser(), ctx.createAnalyser()]
        // o nível bruto (antes do ganho) mostra se a interface está saturando
        const rawAnalyser = ctx.createAnalyser()
        for (const a of [...analysers, rawAnalyser]) a.fftSize = WINDOW
        source.connect(rawAnalyser)
        source.connect(highpass).connect(lowpass).connect(gain).connect(splitter)
        splitter.connect(analysers[0], 0)
        splitter.connect(analysers[1], 1)

        const buffers = [new Float32Array(WINDOW), new Float32Array(WINDOW)]
        const raw = new Float32Array(WINDOW)
        const analyzer = createPitchAnalyzer(WINDOW)
        const tracker = new PitchTracker()
        let current: ChannelPick = 0
        let lastHeard = 0
        let lastUi = 0
        let lastLoud = performance.now()
        let clipUntil = 0
        let level = 0

        const loop = () => {
          const now = performance.now()
          const opts = optionsRef.current
          analyzer.minClarity = CLARITY[opts.sensitivity]

          analysers[0].getFloatTimeDomainData(buffers[0])
          analysers[1].getFloatTimeDomainData(buffers[1])
          const levels = [rms(buffers[0]), rms(buffers[1])]
          if (levels[1] > 1e-6 && Math.abs(levels[1] - levels[0]) > 1e-6) stereo = true
          if (!stereo || opts.channel === "esquerdo") current = 0
          else if (opts.channel === "direito") current = 1
          else current = pickChannel(levels[0], levels[1], current)
          const buffer = buffers[current]
          const db = toDecibels(levels[current])

          rawAnalyser.getFloatTimeDomainData(raw)
          if (peak(raw) >= 0.985) clipUntil = now + 1200
          if (db > LOW_SIGNAL_DB) lastLoud = now

          // nível exibido: -70 dB … -6 dB → 0 … 1, com queda suave
          const target = Math.min(1, Math.max(0, (db + 70) / 64))
          level = target > level ? target : level * 0.9 + target * 0.1

          let live = false
          if (db > GATE_DB[opts.sensitivity]) {
            const reading = analyzer.analyze(buffer, ctx.sampleRate)
            if (reading) {
              frequencyRef.current = tracker.push(reading.frequency)
              lastHeard = now
              live = true
            }
          }
          if (!live && frequencyRef.current !== null && now - lastHeard > HOLD_MS) {
            frequencyRef.current = null
            tracker.reset()
          }
          liveRef.current = live

          if (now - lastUi >= UI_INTERVAL_MS) {
            lastUi = now
            setState({
              status: "listening",
              error: null,
              frequency: frequencyRef.current,
              live,
              level,
              clipping: now < clipUntil,
              lowSignal: now - lastLoud > LOW_SIGNAL_MS,
              channel: stereo ? current : null,
              deviceLabel,
              fellBack,
            })
          }
          if (resources.current) resources.current.raf = requestAnimationFrame(loop)
        }

        resources.current = {
          stream,
          gain,
          nodes: [source, highpass, lowpass, gain, splitter, rawAnalyser, ...analysers],
          raf: requestAnimationFrame(loop),
        }
        // se o cabo for desconectado, a faixa termina: avisa em vez de ficar mudo
        track?.addEventListener("ended", () => {
          if (resources.current?.stream !== stream) return
          release()
          setState({ ...IDLE, status: "error", error: "A entrada de áudio foi desconectada. Reconecte o cabo e ligue de novo." })
        })
      } catch (error) {
        setState({ ...IDLE, status: "error", error: describeError(error) })
      }
    },
    [deviceId, release]
  )

  // trocou a entrada com o afinador ligado: religa já na nova
  const listening = state.status === "listening"
  const startRef = useRef(start)
  useEffect(() => {
    startRef.current = start
  }, [start])
  useEffect(() => {
    if (resources.current) void startRef.current(deviceId)
  }, [deviceId])

  // desliga a entrada ao sair da página
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      release()
    }
  }, [release])

  return { ...state, listening, start, stop, frequencyRef, liveRef }
}
