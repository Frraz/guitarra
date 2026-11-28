import { describe, expect, it } from "vitest"

import { renderPluck } from "@/lib/audio/pluck"
import { centsOff, noteToFrequency } from "@/lib/music/notes"
import {
  createPitchAnalyzer,
  guessGuitarInput,
  matchString,
  peak,
  pickChannel,
  PitchSmoother,
  PitchTracker,
  rms,
} from "@/features/tuner/pitch"
import { getTuning } from "@/features/tuner/tunings"

const SR = 48000
const SIZE = 4096

/** Sinal sintético com harmônicos (parecido com uma corda), com fundamental opcionalmente fraca. */
function harmonicSignal(frequency: number, fundamental = 1, offset = 0) {
  const buffer = new Float32Array(SIZE)
  const amps = [fundamental, 0.6, 0.35, 0.2, 0.12]
  for (let i = 0; i < SIZE; i++) {
    const t = (i + offset) / SR
    let v = 0
    amps.forEach((a, h) => (v += a * Math.sin(2 * Math.PI * frequency * (h + 1) * t + h)))
    buffer[i] = v * 0.2
  }
  return buffer
}

describe("detecção de altura", () => {
  const analyzer = createPitchAnalyzer(SIZE)

  it.each([
    ["E2", 82.407],
    ["D2", 73.416],
    ["B1", 61.735],
    ["F#1", 46.249],
    ["A2", 110],
    ["G3", 195.998],
    ["E4", 329.628],
  ])("detecta %s com erro menor que 1 cent", (_note, frequency) => {
    const reading = analyzer.analyze(harmonicSignal(frequency), SR)
    expect(reading).not.toBeNull()
    expect(Math.abs(centsOff(reading!.frequency, frequency))).toBeLessThan(1)
  })

  it("ignora silêncio e ruído", () => {
    expect(analyzer.analyze(new Float32Array(SIZE), SR)).toBeNull()
    const noise = new Float32Array(SIZE).map(() => Math.random() * 0.2 - 0.1)
    expect(analyzer.analyze(noise, SR)).toBeNull()
  })

  it("o som de referência (Karplus-Strong) sai afinado", () => {
    for (const note of ["E2", "A2", "D3", "G3", "B3", "E4"]) {
      const f = noteToFrequency(note)
      const samples = renderPluck(f, SR, { duration: 0.6 })
      const window = samples.slice(SR * 0.2, SR * 0.2 + SIZE)
      const reading = analyzer.analyze(window, SR)
      expect(reading, note).not.toBeNull()
      expect(Math.abs(centsOff(reading!.frequency, f)), note).toBeLessThan(2)
    }
  })
})

describe("escolha da corda no modo automático", () => {
  const targets = getTuning("padrao").strings.map((n) => noteToFrequency(n))

  it("escolhe a corda mais próxima", () => {
    expect(matchString(81, targets).index).toBe(0)
    expect(matchString(112, targets).index).toBe(1)
    expect(matchString(330.5, targets).index).toBe(5)
    expect(matchString(247.5, targets).index).toBe(4)
  })

  it("corrige leitura uma oitava acima nas cordas graves", () => {
    // Mi grave lido como 164,8 Hz (2º harmônico) deve ser tratado como 6ª corda
    const match = matchString(82.407 * 2, targets)
    expect(match.index).toBe(0)
    expect(Math.abs(match.cents)).toBeLessThan(1)
  })

  it("suaviza leituras com mediana e reinicia na troca de nota", () => {
    const s = new PitchSmoother(5)
    s.push(110)
    s.push(110.2)
    expect(s.push(140)).toBe(140) // salto grande: recomeça
    s.push(110)
    const smoothed = new PitchSmoother(3)
    smoothed.push(110)
    smoothed.push(111)
    expect(smoothed.push(110.5)).toBe(110.5)
  })
})

describe("entrada de interface/pedaleira", () => {
  /** guitarra com distorção: sinal amplificado e cortado (clipping) */
  const distorted = (frequency: number) => harmonicSignal(frequency).map((v) => Math.max(-0.3, Math.min(0.3, v * 6)))

  it.each([
    ["E2", 82.407],
    ["A2", 110],
    ["D3", 146.832],
    ["E4", 329.628],
  ])("detecta %s mesmo com distorção, na sensibilidade alta", (_note, frequency) => {
    const reading = createPitchAnalyzer(SIZE, 0.78).analyze(distorted(frequency), SR)
    expect(reading).not.toBeNull()
    expect(Math.abs(centsOff(reading!.frequency, frequency))).toBeLessThan(3)
  })

  it("sinal fraco: com ganho a leitura é a mesma (a detecção não depende do volume)", () => {
    const weak = harmonicSignal(110).map((v) => v * 0.01)
    expect(rms(weak)).toBeLessThan(0.005)
    const reading = createPitchAnalyzer(SIZE).analyze(weak.map((v) => v * 15.8), SR)
    expect(Math.abs(centsOff(reading!.frequency, 110))).toBeLessThan(1)
    expect(peak([0.1, -0.9, 0.5])).toBe(0.9)
  })

  it("canal automático escolhe o canal com sinal e não fica pulando", () => {
    expect(pickChannel(0.0001, 0.05, 0)).toBe(1)
    expect(pickChannel(0.05, 0.0001, 1)).toBe(0)
    expect(pickChannel(0.04, 0.05, 0)).toBe(0)
    expect(pickChannel(0, 0, 0)).toBe(0)
  })

  it("reconhece interfaces USB e ignora o microfone interno", () => {
    const list = [
      { deviceId: "default", label: "Padrão - Microfone interno" },
      { deviceId: "a", label: "Built-in Audio Analog Stereo" },
      { deviceId: "b", label: "Cube Baby Analog Stereo" },
    ]
    expect(guessGuitarInput(list)?.deviceId).toBe("b")
    expect(guessGuitarInput([{ deviceId: "c", label: "USB Audio Device Mono" }])?.deviceId).toBe("c")
    expect(guessGuitarInput([{ deviceId: "a", label: "Built-in Audio Analog Stereo" }])).toBeUndefined()
  })

  it("suavização: firme parada e rápida na troca de nota", () => {
    const tracker = new PitchTracker()
    let out = 0
    for (const f of [110, 110.3, 109.8, 110.2, 110, 109.9]) out = tracker.push(f)
    expect(Math.abs(centsOff(out, 110))).toBeLessThan(2)
    // leitura isolada errada (um harmônico) não puxa o ponteiro
    tracker.push(110.05)
    tracker.push(220)
    expect(Math.abs(centsOff(tracker.push(110), 110))).toBeLessThan(3)
    // corda nova: em poucas leituras já está na nota nova
    for (const f of [146.8, 146.8, 146.8]) out = tracker.push(f)
    expect(Math.abs(centsOff(out, 146.8))).toBeLessThan(1)
  })

  it("corrige leitura uma oitava abaixo no modo automático", () => {
    const targets = getTuning("padrao").strings.map((n) => noteToFrequency(n))
    // Si2 não é nenhuma corda (nem a oitava de baixo dela): é a 2ª corda (Si3) lida uma oitava abaixo
    expect(matchString(246.94 / 2, targets).index).toBe(4)
  })
})
