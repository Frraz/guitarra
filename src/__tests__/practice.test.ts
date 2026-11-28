import { describe, expect, it } from "vitest"

import { getChord } from "@/features/chords/catalog"
import { soundForStep } from "@/features/progressions/step-sound"
import { upStrokeStrings } from "@/lib/audio/pluck"
import { frequencyToMidi } from "@/lib/music/notes"
import { isDone, lastDays, practiceStreak } from "@/stores/practice"

const midi = (f: number) => Math.round(frequencyToMidi(f))

describe("som de cada passo da levada", () => {
  it("para baixo toca todas as cordas; para cima, as agudas ao contrário", () => {
    const g = getChord("G")
    const down = soundForStep("x", g)!
    expect(down.kind).toBe("strum")
    if (down.kind !== "strum") return
    expect(down.frequencies.map(midi)).toEqual([43, 47, 50, 55, 62, 67])
    const up = soundForStep("u", g)!
    if (up.kind !== "strum") throw new Error()
    expect(up.direction).toBe("up")
    expect(upStrokeStrings(up.frequencies).map(midi)).toEqual([67, 62, 55, 50])
  })

  it("abafados e pausa", () => {
    const e5 = getChord("pc-r6-E")
    expect(soundForStep("m", e5)).toMatchObject({ kind: "strum", palmMute: true })
    expect(soundForStep("k", e5)).toMatchObject({ kind: "strum", dead: true })
    expect(soundForStep("-", e5)).toBeNull()
  })

  it("baixo e dedilhado pegam as cordas certas", () => {
    const c = getChord("C") // x 3 2 0 1 0
    expect(midi((soundForStep("b", c) as { frequency: number }).frequency)).toBe(48) // C3
    expect(midi((soundForStep("3", c) as { frequency: number }).frequency)).toBe(55) // G3 solta
    expect(midi((soundForStep("1", c) as { frequency: number }).frequency)).toBe(64) // E4 solta
    // D/F#: baixo é o Fá♯ da 6ª corda
    expect(midi((soundForStep("b", getChord("D/F#")) as { frequency: number }).frequency)).toBe(42)
    // power chord não tem 1ª corda: usa a nota mais aguda
    expect(midi((soundForStep("1", getChord("pc-r6-E")) as { frequency: number }).frequency)).toBe(52)
  })
})

describe("histórico de prática", () => {
  it("conta a sequência de dias até hoje (ou ontem)", () => {
    const days = { "2026-11-23": 120, "2026-11-24": 600, "2026-11-25": 90 }
    expect(practiceStreak(days, "2026-11-25")).toBe(3)
    expect(practiceStreak(days, "2026-11-26")).toBe(3)
    expect(practiceStreak(days, "2026-11-27")).toBe(0)
    expect(practiceStreak({ "2026-11-25": 30 }, "2026-11-25")).toBe(0)
  })

  it("atravessa a virada do mês", () => {
    expect(practiceStreak({ "2026-11-30": 100, "2026-12-01": 100 }, "2026-12-01")).toBe(2)
  })

  it("lista os últimos dias", () => {
    const week = lastDays({ "2026-11-25": 300 }, 7, "2026-11-25")
    expect(week).toHaveLength(7)
    expect(week[0].day).toBe("2026-11-19")
    expect(week[6]).toEqual({ day: "2026-11-25", seconds: 300 })
  })

  it("concluído pela meta de BPM ou marcado", () => {
    const p = { id: "t1-1", bpm: { goal: 90 } }
    expect(isDone(p, {}, {})).toBe(false)
    expect(isDone(p, { "t1-1": 90 }, {})).toBe(true)
    expect(isDone(p, {}, { "t1-1": true })).toBe(true)
  })
})
