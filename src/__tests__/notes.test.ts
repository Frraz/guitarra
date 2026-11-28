import { describe, expect, it } from "vitest"

import {
  centsOff,
  nearestNote,
  noteToFrequency,
  parseNote,
  portugueseName,
  prettyName,
} from "@/lib/music/notes"

describe("notas", () => {
  it("converte nomes em MIDI", () => {
    expect(parseNote("A4").midi).toBe(69)
    expect(parseNote("E2").midi).toBe(40)
    expect(parseNote("Eb2").midi).toBe(39)
    expect(parseNote("C#3").midi).toBe(49)
    expect(parseNote("B1").midi).toBe(35)
  })

  it("calcula frequências das cordas soltas (A4 = 440)", () => {
    expect(noteToFrequency("E2")).toBeCloseTo(82.407, 2)
    expect(noteToFrequency("A2")).toBeCloseTo(110, 3)
    expect(noteToFrequency("D3")).toBeCloseTo(146.832, 2)
    expect(noteToFrequency("G3")).toBeCloseTo(195.998, 2)
    expect(noteToFrequency("B3")).toBeCloseTo(246.942, 2)
    expect(noteToFrequency("E4")).toBeCloseTo(329.628, 2)
  })

  it("respeita a calibração do A4", () => {
    expect(noteToFrequency("A4", 432)).toBe(432)
    expect(noteToFrequency("E2", 432)).toBeCloseTo(80.909, 2)
  })

  it("mede cents e encontra a nota mais próxima", () => {
    expect(centsOff(440 * 2 ** (10 / 1200), 440)).toBeCloseTo(10, 6)
    const n = nearestNote(83)
    expect(n.name).toBe("E")
    expect(n.octave).toBe(2)
    expect(n.cents).toBeGreaterThan(12)
    expect(n.cents).toBeLessThan(13)
    expect(nearestNote(432, 432).name).toBe("A")
  })

  it("formata nomes em português", () => {
    expect(portugueseName("E")).toBe("Mi")
    expect(portugueseName("Eb")).toBe("Mi♭")
    expect(portugueseName("F#")).toBe("Fá♯")
    expect(prettyName("Bb")).toBe("B♭")
    expect(prettyName("C#")).toBe("C♯")
    expect(prettyName("B")).toBe("B")
  })
})
