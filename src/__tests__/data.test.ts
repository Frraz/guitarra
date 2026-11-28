import { describe, expect, it } from "vitest"

import { CHORD_ORDER, CHORDS, chordFrequencies } from "@/features/chords/chords"
import { formatProgression, PDF_PROGRESSIONS as PROGRESSIONS } from "@/features/progressions/progressions"
import { buildTimeline, positionAt } from "@/features/progressions/timeline"
import { TUNINGS } from "@/features/tuner/tunings"
import { parseNote } from "@/lib/music/notes"
import { registerTap, tempoMarking } from "@/features/metronome/tap-tempo"

describe("dados", () => {
  it("todas as afinações têm 6 cordas válidas e ids únicos", () => {
    const ids = new Set(TUNINGS.map((t) => t.id))
    expect(ids.size).toBe(TUNINGS.length)
    for (const t of TUNINGS) {
      expect(t.strings).toHaveLength(6)
      t.strings.forEach((s) => expect(() => parseNote(s)).not.toThrow())
    }
  })

  it("Drop D tem as frequências esperadas", () => {
    const dropD = TUNINGS.find((t) => t.id === "drop-d")!
    expect(dropD.strings).toEqual(["D2", "A2", "D3", "G3", "B3", "E4"])
  })

  it("todo acorde das progressões existe no dicionário", () => {
    expect(PROGRESSIONS).toHaveLength(12)
    for (const p of PROGRESSIONS) for (const m of p.measures) for (const c of m) expect(CHORDS[c]).toBeDefined()
  })

  it("acordes: dedos só onde há casa pressionada", () => {
    for (const id of CHORD_ORDER) {
      const c = CHORDS[id]
      c.frets.forEach((fret, i) => {
        const finger = c.fingers[i]
        if (fret === null || fret === 0) expect(finger).toBeNull()
        else expect(finger).toBeGreaterThanOrEqual(1)
      })
    }
  })

  it("C soa C-E-G", () => {
    const names = chordFrequencies(CHORDS.C).map((f) => Math.round(12 * Math.log2(f / 440) + 69) % 12)
    expect(new Set(names)).toEqual(new Set([0, 4, 7]))
  })

  it("formata como no PDF", () => {
    expect(formatProgression(PROGRESSIONS[4])).toBe("| E | A | D A |")
    expect(formatProgression(PROGRESSIONS[11])).toBe("| G Am | D Em |")
  })
})

describe("linha do tempo das progressões", () => {
  it("progressão 5: último compasso dividido em 2 + 2 tempos", () => {
    const t = buildTimeline(PROGRESSIONS[4].measures)
    expect(t.totalBeats).toBe(12)
    expect(t.events.map((e) => [e.chord, e.startBeat, e.beats])).toEqual([
      ["E", 0, 4],
      ["A", 4, 4],
      ["D", 8, 2],
      ["A", 10, 2],
    ])
  })

  it("progressão 12: troca a cada 2 tempos e dá a volta", () => {
    const t = buildTimeline(PROGRESSIONS[11].measures)
    expect(t.totalBeats).toBe(8)
    expect(t.events[positionAt(t, 0).eventIndex].chord).toBe("G")
    expect(t.events[positionAt(t, 2).eventIndex].chord).toBe("Am")
    expect(t.events[positionAt(t, 5).eventIndex].chord).toBe("D")
    expect(t.events[positionAt(t, 7).eventIndex].chord).toBe("Em")
    const wrap = positionAt(t, 8)
    expect(t.events[wrap.eventIndex].chord).toBe("G")
    expect(wrap.loop).toBe(1)
    expect(positionAt(t, 7).nextIndex).toBe(0)
  })

  it("progressão 7: tempos restantes até a troca", () => {
    const t = buildTimeline(PROGRESSIONS[6].measures)
    const p = positionAt(t, 1)
    expect(t.events[p.eventIndex].chord).toBe("D")
    expect(p.beatsLeft).toBe(1)
    expect(t.events[p.nextIndex].chord).toBe("C")
  })
})

describe("tap tempo", () => {
  it("calcula BPM pela média dos intervalos", () => {
    let state = registerTap([], 0)
    state = registerTap(state.taps, 500)
    state = registerTap(state.taps, 1000)
    expect(state.bpm).toBe(120)
  })

  it("recomeça após pausa longa", () => {
    const state = registerTap([0, 500], 5000)
    expect(state.taps).toEqual([5000])
    expect(state.bpm).toBeNull()
  })

  it("nomeia o andamento", () => {
    expect(tempoMarking(60)).toBe("Larghetto")
    expect(tempoMarking(120)).toBe("Allegro")
  })
})
