import { describe, expect, it } from "vitest"

import { getChord, isPlayableIn } from "@/features/chords/catalog"
import { STATIC_PROGRESSIONS } from "@/features/progressions/library"
import {
  getPattern,
  measureSteps,
  meterOf,
  METERS,
  PATTERN_ORDER,
  PATTERNS,
  patternsForMeter,
  stepIndexAt,
} from "@/features/progressions/patterns"
import { formatProgression, PDF_PROGRESSIONS } from "@/features/progressions/progressions"
import { buildTimeline, positionAt } from "@/features/progressions/timeline"
import { getTrack, levelOf, TRACK_PROGRESSIONS as TRILHA, TRACKS } from "@/features/progressions/trilhas"
import { parseStoredProgressions } from "@/features/progressions/validation"

describe("progressões", () => {
  it("ids únicos em todas as coleções", () => {
    const ids = STATIC_PROGRESSIONS.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(PDF_PROGRESSIONS).toHaveLength(12)
  })

  it.each(STATIC_PROGRESSIONS.map((p) => [p.id, p] as const))("%s: acordes existem, valem na afinação e dividem o compasso", (_id, p) => {
    for (const measure of p.measures) {
      expect([1, 2, 4]).toContain(measure.length)
      for (const id of measure) expect(isPlayableIn(getChord(id), p.tuning), id).toBe(true)
    }
    expect(PATTERN_ORDER).toContain(p.patternId)
    expect(p.bpm.start).toBeLessThanOrEqual(p.bpm.goal)
    expect(p.bpm.start).toBeGreaterThanOrEqual(30)
    expect(p.bpm.goal).toBeLessThanOrEqual(250)
  })

  it("sete trilhas, cada nível com pelo menos 3 exercícios e níveis numerados em ordem", () => {
    expect(TRACKS.map((t) => t.id)).toEqual(["mao-direita", "levadas", "rock", "abertos", "louvor", "harmonia", "improviso"])
    for (const track of TRACKS) {
      track.levels.forEach((l, i) => expect(l.level).toBe(i + 1))
      for (const l of track.levels) {
        expect(track.progressions.filter((p) => p.level === l.level).length, `${track.id} nível ${l.level}`).toBeGreaterThanOrEqual(3)
      }
      for (const p of track.progressions) {
        expect(p.track).toBe(track.id)
        expect(levelOf(p)).toBeDefined()
      }
    }
  })

  it("trilha de rock: mantém os ids antigos e o Drop D só nos níveis 6 e 10", () => {
    const rock = getTrack("rock")!
    expect(rock.levels).toHaveLength(10)
    // ids da versão anterior (os BPMs salvos dependem deles): 3 no nível 1 e 4 nos demais
    for (let level = 1; level <= 6; level++) {
      for (let n = 1; n <= (level === 1 ? 3 : 4); n++) expect(TRILHA.some((p) => p.id === `t${level}-${n}`)).toBe(true)
    }
    expect(rock.progressions.filter((p) => p.tuning === "drop-d").every((p) => p.level === 6 || p.level === 10)).toBe(true)
  })

  it.each(TRILHA.map((p) => [p.id, p] as const))("%s: levada combina com o compasso", (_id, p) => {
    const meter = meterOf(p)
    expect(patternsForMeter(meter).map((pt) => pt.id)).toContain(p.patternId)
    const t = buildTimeline(p.measures, METERS[meter].beatsPerBar)
    expect(t.totalBeats).toBe(p.measures.length * METERS[meter].beatsPerBar)
  })

  it("formata como no PDF, com acidentes tipográficos", () => {
    expect(formatProgression(PDF_PROGRESSIONS[4])).toBe("| E | A | D A |")
    expect(formatProgression(TRILHA.find((p) => p.id === "t5-2")!)).toBe("| E5 | B♭5 | E5 | A5 |")
  })
})

describe("levadas", () => {
  it("cada levada tem tempos do compasso × subdivisão passos", () => {
    for (const id of PATTERN_ORDER) {
      const p = PATTERNS[id]
      if (id === "acorde") continue
      expect(p.steps, id).toHaveLength(METERS[p.meter!].beatsPerBar * p.subdivision)
    }
    expect(getPattern("nao-existe").id).toBe("acorde")
  })

  it("a 'uma por acorde' serve para qualquer compasso", () => {
    expect(meterOf({ patternId: "acorde", meter: "3/4" })).toBe("3/4")
    expect(meterOf({ patternId: "acorde" })).toBe("4/4")
    expect(meterOf({ patternId: "valsa", meter: "4/4" })).toBe("3/4")
    const t = buildTimeline([["G", "C"]], 3)
    expect(measureSteps(PATTERNS.acorde, t.events, 3)).toEqual(["x", "-", "x"])
  })

  it("6/8 conta dois tempos de três colcheias", () => {
    expect(stepIndexAt(1, 2, 3, 2)).toBe(5)
    expect(stepIndexAt(2, 0, 3, 2)).toBe(0)
  })

  it("'uma por acorde' palheta em cada troca do compasso", () => {
    const t = buildTimeline([["pc-r6-G", "pc-r6-A"]])
    expect(measureSteps(PATTERNS.acorde, t.events)).toEqual(["x", "-", "x", "-"])
  })

  it("acha o passo atual a partir do tempo e da subdivisão", () => {
    expect(stepIndexAt(0, 0, 2)).toBe(0)
    expect(stepIndexAt(1, 1, 2)).toBe(3)
    expect(stepIndexAt(7, 3, 4)).toBe(15)
    expect(stepIndexAt(8, 0, 4)).toBe(0)
  })

  it("linha do tempo com 2 acordes por compasso na trilha", () => {
    const t = buildTimeline(TRILHA.find((p) => p.id === "t6-4")!.measures)
    expect(t.totalBeats).toBe(16)
    expect(t.events[positionAt(t, 10).eventIndex].chord).toBe("pc-dropd-G")
  })
})

describe("arquivo de progressões", () => {
  const valid = {
    id: "minha-abc123",
    title: "Riff de treino",
    tuning: "drop-d",
    measures: [["pc-dropd-D"], ["pc-dropd-F", "pc-dropd-G"]],
    patternId: "colcheias-pm",
    bpm: { start: 70, goal: 120 },
  }

  it("aceita uma lista válida", () => {
    expect(parseStoredProgressions([valid])).toEqual([valid])
    expect(parseStoredProgressions([])).toEqual([])
  })

  it.each([
    ["id", { ...valid, id: "../etc" }],
    ["nome vazio", { ...valid, title: "   " }],
    ["afinação", { ...valid, tuning: "drop-z" }],
    ["sem compassos", { ...valid, measures: [] }],
    ["compasso vazio", { ...valid, measures: [[]] }],
    ["acorde inválido", { ...valid, measures: [["<script>"]] }],
    ["bpm fora", { ...valid, bpm: { start: 10, goal: 120 } }],
    ["bpm invertido", { ...valid, bpm: { start: 150, goal: 120 } }],
  ])("rejeita %s", (_caso, bad) => {
    expect(() => parseStoredProgressions([bad])).toThrow()
  })

  it("rejeita ids repetidos e formato que não é lista", () => {
    expect(() => parseStoredProgressions([valid, valid])).toThrow()
    expect(() => parseStoredProgressions({})).toThrow()
  })
})

describe("arquivo de progressões: campos novos", () => {
  const base = {
    id: "minha-hino",
    title: "Hino em 3/4",
    tuning: "padrao",
    measures: [["G"], ["D/F#"], ["Em"], ["C"]],
    patternId: "acorde",
    bpm: { start: 60, goal: 100 },
  }

  it("aceita compasso, timbre e inversões", () => {
    const [p] = parseStoredProgressions([{ ...base, meter: "3/4", tone: "drive" }])
    expect(p.meter).toBe("3/4")
    expect(p.tone).toBe("drive")
    expect(p.measures[1]).toEqual(["D/F#"])
  })

  it("arquivos antigos (sem os campos) continuam válidos", () => {
    const [p] = parseStoredProgressions([base])
    expect(p.meter).toBeUndefined()
    expect(p.tone).toBeUndefined()
  })

  it("recusa compasso ou timbre desconhecido", () => {
    expect(() => parseStoredProgressions([{ ...base, meter: "5/4" }])).toThrow(/compasso/)
    expect(() => parseStoredProgressions([{ ...base, tone: "fuzz" }])).toThrow(/timbre/)
  })
})
