import { describe, expect, it } from "vitest"

import { getChord } from "@/features/chords/catalog"
import { chordMidiNotes, QUALITY_FORMULA, type Chord } from "@/features/chords/chords"
import { progressionInTuning, retuneProgression } from "@/features/chords/retune"
import { diagramBaseFret } from "@/features/chords/shapes"
import { STATIC_PROGRESSIONS } from "@/features/progressions/library"
import { PDF_PROGRESSIONS } from "@/features/progressions/progressions"
import { TRACK_PROGRESSIONS as TRILHA } from "@/features/progressions/trilhas"
import { getTuning, PRACTICE_TUNINGS } from "@/features/tuner/tunings"
import { parseNote } from "@/lib/music/notes"

const midis = (id: string) => getTuning(id).strings.map((n) => parseNote(n).midi)
const trilha = (id: string) => TRILHA.find((p) => p.id === id)!
const symbols = (measures: string[][], chordOf: (id: string) => Chord) => measures.map((m) => m.map((id) => chordOf(id).symbol))
const frets = (measures: string[][], chordOf: (id: string) => Chord) => measures.map((m) => m.map((id) => chordOf(id).frets))

const FORMULAS = QUALITY_FORMULA

describe("afinações de prática", () => {
  it("são 6 da família padrão e 6 drops", () => {
    expect(PRACTICE_TUNINGS.filter((t) => t.practice!.family === "padrao")).toHaveLength(6)
    expect(PRACTICE_TUNINGS.filter((t) => t.practice!.family === "drop")).toHaveLength(6)
  })

  it.each(PRACTICE_TUNINGS.map((t) => [t.id, t] as const))("%s = referência da família deslocada", (_id, t) => {
    const ref = midis(t.practice!.family === "padrao" ? "padrao" : "drop-d")
    expect(midis(t.id)).toEqual(ref.map((m) => m + t.practice!.shift))
  })
})

describe("conversão de progressões", () => {
  it("Escada menor em meio tom abaixo: mesmos dedos, soando meio tom abaixo", () => {
    const p = trilha("t2-2")
    const r = retuneProgression(p.measures, "padrao", "meio-tom-abaixo")!
    expect(r.mode).toBe("desenho")
    expect(frets(p.measures, r.chordOf)).toEqual(frets(p.measures, getChord))
    expect(symbols(p.measures, r.chordOf)).toEqual([["Eb5"], ["F#5"], ["G#5"], ["F#5"]])
    expect(r.chordOf(p.measures[0][0]).hint).toBe("desenho de E5")
  })

  it("Cadência do metal em Drop D: power chord da 6ª vira um dedo e os da 5ª descem duas casas", () => {
    const p = trilha("t3-1")
    const r = retuneProgression(p.measures, "padrao", "drop-d")!
    expect(r.mode).toBe("riff")
    expect(symbols(p.measures, r.chordOf)).toEqual([["D5"], ["Bb5"], ["C5"], ["D5"]])
    expect(frets(p.measures, r.chordOf)).toEqual([
      [[0, 0, 0, null, null, null]],
      [[null, 1, 3, 3, null, null]],
      [[null, 3, 5, 5, null, null]],
      [[0, 0, 0, null, null, null]],
    ])
  })

  it("exercício de Drop D tocado em Padrão: mesmas casas, forma de 3 dedos", () => {
    const p = trilha("t6-1")
    const r = retuneProgression(p.measures, "drop-d", "padrao")!
    expect(symbols(p.measures, r.chordOf)).toEqual([["E5"], ["G5"], ["A5"], ["E5"]])
    expect(r.chordOf(p.measures[1][0]).frets).toEqual([3, 5, 5, null, null, null])
  })

  it("exercício de Drop D em Drop C: mesmo desenho de um dedo, um tom abaixo", () => {
    const p = trilha("t6-1")
    const r = retuneProgression(p.measures, "drop-d", "drop-c")!
    expect(r.mode).toBe("desenho")
    expect(symbols(p.measures, r.chordOf)).toEqual([["C5"], ["Eb5"], ["F5"], ["C5"]])
    expect(r.chordOf(p.measures[1][0]).frets).toEqual([3, 3, 3, null, null, null])
  })

  it("acordes abertos do PDF: família padrão sim, drop não (o G usa a 6ª corda)", () => {
    const p = PDF_PROGRESSIONS[0] // D G A G
    const r = retuneProgression(p.measures, "padrao", "tom-abaixo")!
    expect(symbols(p.measures, r.chordOf)).toEqual([["C"], ["F"], ["G"], ["F"]])
    expect(r.chordOf("G").name).toBe("Fá maior")
    expect(retuneProgression(p.measures, "padrao", "drop-c")).toBeNull()

    const fallback = progressionInTuning(p, "drop-c")
    expect(fallback.fellBack).toBe(true)
    expect(fallback.blocker?.symbol).toBe("G")
    expect(fallback.retuned.tuningId).toBe("padrao")
  })

  it("sem 6ª corda, acordes abertos vão para os drops pelo desenho", () => {
    const measures = [["D"], ["A"], ["Am"]]
    const r = retuneProgression(measures, "padrao", "drop-c")!
    expect(r.mode).toBe("desenho")
    expect(symbols(measures, r.chordOf)).toEqual([["C"], ["G"], ["Gm"]])
  })

  it("preferência 'original' mantém a afinação do exercício", () => {
    const t = progressionInTuning(trilha("t6-1"), "original")
    expect(t.retuned.tuningId).toBe("drop-d")
    expect(t.fellBack).toBe(false)
  })

  const pairs = STATIC_PROGRESSIONS.flatMap((p) => PRACTICE_TUNINGS.map((t) => [p.id, t.id, p] as const))

  it.each(pairs)("%s em %s: soa a fórmula certa e todas as raízes andam juntas", (_pid, tuningId, p) => {
    const r = retuneProgression(p.measures, p.tuning, tuningId)
    if (!r) {
      // só não converte quando há acorde cheio usando a 6ª corda (entre famílias)
      expect(p.measures.flat().map(getChord).some((c) => c.frets[0] !== null && c.quality !== "power")).toBe(true)
      return
    }
    expect(r.tuningId).toBe(tuningId)
    const shifts = new Set<number>()
    for (const id of new Set(p.measures.flat())) {
      const original = getChord(id)
      const chord = r.chordOf(id)
      const pcs = new Set(chordMidiNotes(chord).map((m) => m % 12))
      const allowed = new Set(FORMULAS[chord.quality].map((i) => (chord.root + i) % 12))
      if (chord.bass !== undefined) allowed.add(chord.bass)
      for (const pc of pcs) expect(allowed, `${id}`).toContain(pc)
      expect(pcs.has(chord.root), `${id}`).toBe(true)
      expect(chordMidiNotes(chord)[0] % 12).toBe(chord.bass ?? chord.root)
      shifts.add((((chord.root - original.root) % 12) + 12) % 12)
      const pressed = chord.frets.filter((f): f is number => f !== null && f > 0)
      if (pressed.length) {
        expect(Math.max(...pressed)).toBeLessThanOrEqual(15)
        expect(Math.max(...pressed) - diagramBaseFret(chord.frets)).toBeLessThanOrEqual(4)
      }
    }
    expect(shifts.size).toBe(1)
  })
})
