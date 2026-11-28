import { describe, expect, it } from "vitest"

import { ALL_CHORDS, findChord, getChord, isPlayableIn, listChords } from "@/features/chords/catalog"
import { chordMidiNotes, OPEN_CHORDS, QUALITY_FORMULA, type Chord } from "@/features/chords/chords"
import { diagramBaseFret } from "@/features/chords/shapes"
import { prettySymbol } from "@/features/chords/catalog"

const pcsOf = (c: Chord) => new Set(chordMidiNotes(c).map((m) => m % 12))

describe("gerador de acordes", () => {
  it("gera o catálogo completo com ids únicos", () => {
    const ids = new Set(ALL_CHORDS.map((c) => c.id))
    expect(ids.size).toBe(ALL_CHORDS.length)
    // 8 do PDF + abertos + 24 power (r6/r5) + D5 solto + 12 Drop D + 6 tipos × 2 formas × 11 pestanas
    expect(ALL_CHORDS).toHaveLength(8 + OPEN_CHORDS.length + 24 + 1 + 12 + 6 * 2 * 11)
  })

  it.each(ALL_CHORDS.map((c) => [c.id, c] as const))(
    "%s soa as notas da fórmula (a quinta pode faltar), com o baixo certo",
    (_id, chord) => {
      const formula = QUALITY_FORMULA[chord.quality]
      const allowed = new Set(formula.map((i) => (chord.root + i) % 12))
      if (chord.bass !== undefined) allowed.add(chord.bass)
      const required = formula.filter((i) => i !== 7 || chord.quality === "power").map((i) => (chord.root + i) % 12)
      const pcs = pcsOf(chord)
      for (const pc of pcs) expect(allowed).toContain(pc)
      for (const pc of required) expect(pcs).toContain(pc)
      expect(chordMidiNotes(chord)[0] % 12).toBe(chord.bass ?? chord.root)
    }
  )

  it("as pestanas geradas soam o acorde completo (com quinta)", () => {
    for (const chord of ALL_CHORDS.filter((c) => c.family === "pestana" && c.quality !== "maj7")) {
      expect(pcsOf(chord)).toEqual(new Set(QUALITY_FORMULA[chord.quality].map((i) => (chord.root + i) % 12)))
    }
  })

  it("nomes e símbolos dos tipos novos", () => {
    expect(getChord("bar-a7-C").symbol).toBe("C7")
    expect(getChord("bar-a7-C").frets).toEqual([null, 3, 5, 3, 5, 3])
    expect(getChord("bar-em7-Fs").symbol).toBe("F#m7")
    expect(getChord("bar-em7-Fs").name).toBe("Fá♯ menor com sétima")
    expect(getChord("bar-asus4-D").name).toBe("Ré com 4ª suspensa")
    expect(getChord("D/F#").name).toBe("Ré com baixo em Fá♯")
    expect(prettySymbol("D/F#")).toBe("D/F♯")
    expect(prettySymbol("Bb/Eb")).toBe("B♭/E♭")
    expect(prettySymbol("Cadd9")).toBe("Cadd9")
  })

  it.each(ALL_CHORDS.map((c) => [c.id, c] as const))("%s tem dedos coerentes e cabe na janela do desenho", (_id, chord) => {
    chord.frets.forEach((fret, i) => {
      const finger = chord.fingers[i]
      if (fret === null || fret === 0) expect(finger).toBeNull()
      else expect(finger).toBeGreaterThanOrEqual(1)
      if (finger !== null) expect(finger).toBeLessThanOrEqual(4)
    })
    if (chord.barre) {
      const { fret, finger, from, to } = chord.barre
      for (let i = from; i <= to; i++) {
        expect(chord.frets[i]).toBeGreaterThanOrEqual(fret)
      }
      expect(chord.frets[from]).toBe(fret)
      expect(chord.fingers[from]).toBe(finger)
    }
    const pressed = chord.frets.filter((f): f is number => f !== null && f > 0)
    if (pressed.length) expect(Math.max(...pressed) - diagramBaseFret(chord.frets)).toBeLessThanOrEqual(4)
  })

  it("desenhos conhecidos", () => {
    expect(getChord("pc-r6-E").frets).toEqual([0, 2, 2, null, null, null])
    expect(getChord("pc-r6-F").frets).toEqual([1, 3, 3, null, null, null])
    expect(getChord("pc-r6-F").fingers).toEqual([1, 3, 4, null, null, null])
    expect(getChord("pc-r5-C").frets).toEqual([null, 3, 5, 5, null, null])
    expect(getChord("pc-r5-A").frets).toEqual([null, 0, 2, 2, null, null])
    expect(getChord("pc-r4-D").frets).toEqual([null, null, 0, 2, 3, null])
    expect(getChord("pc-dropd-D").frets).toEqual([0, 0, 0, null, null, null])
    expect(getChord("pc-dropd-F").barre).toEqual({ fret: 3, finger: 1, from: 0, to: 2 })
    expect(getChord("bar-e-F").frets).toEqual([1, 3, 3, 2, 1, 1])
    expect(getChord("bar-am-B").frets).toEqual([null, 2, 4, 4, 3, 2])
    expect(getChord("pc-r6-Bb").symbol).toBe("Bb5")
    expect(getChord("pc-r6-Bb").name).toBe("Power chord de Si♭")
    expect(getChord("bar-em-Fs").name).toBe("Fá♯ menor")
  })

  it("Drop D usa a 6ª corda em Ré", () => {
    expect(chordMidiNotes(getChord("pc-dropd-D"))).toEqual([38, 45, 50]) // D2 A2 D3
  })

  it("sabe em que afinação cada desenho vale", () => {
    expect(isPlayableIn(getChord("pc-r5-C"), "drop-d")).toBe(true)
    expect(isPlayableIn(getChord("pc-r6-G"), "drop-d")).toBe(false)
    expect(isPlayableIn(getChord("pc-dropd-F"), "padrao")).toBe(false)
    expect(isPlayableIn(getChord("Am"), "drop-d")).toBe(true)
    expect(isPlayableIn(getChord("E"), "drop-d")).toBe(false)
  })

  it("filtra por nota, tipo e afinação", () => {
    const g5 = listChords({ tuning: "padrao", quality: "power", root: 7 }).map((c) => c.id)
    expect(g5).toEqual(["pc-r6-G", "pc-r5-G"])
    const cMaior = listChords({ quality: "maior", root: 0 }).map((c) => c.id)
    expect(cMaior).toEqual(["C", "C/E", "C/G", "bar-e-C", "bar-a-C"])
    expect(listChords({ tuning: "drop-d", quality: "power", root: 2 }).map((c) => c.id)).toContain("pc-dropd-D")
    expect(findChord("nao-existe")).toBeUndefined()
  })

  it("janela do diagrama", () => {
    expect(diagramBaseFret([null, 3, 5, 5, null, null])).toBe(1)
    expect(diagramBaseFret([5, 7, 7, null, null, null])).toBe(5)
    expect(diagramBaseFret([7, 9, 9, 8, 7, 7])).toBe(7)
    expect(diagramBaseFret([0, 0, 0, null, null, null])).toBe(1)
  })
})
