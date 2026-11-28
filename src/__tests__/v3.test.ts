import { describe, expect, it } from "vitest"

import { getChord } from "@/features/chords/catalog"
import { capoSuggestion, transposeChordId, transposeMeasures } from "@/features/chords/transpose"
import { dailyRoutine } from "@/features/home/routine"
import { isGapBar } from "@/features/metronome/engine"
import { handMotion, METERS, PATTERN_ORDER, PATTERNS } from "@/features/progressions/patterns"
import { soundForStep } from "@/features/progressions/step-sound"
import { getTrack, STAGES, TRACKS } from "@/features/progressions/trilhas"
import {
  bluesShape,
  keyShift,
  MAX_FRET,
  midiAt,
  pcAt,
  pentatonicShape,
  shapePositions,
} from "@/features/solo/fretboard"
import { groups, groupsUpDown, thirds, upDown } from "@/features/solo/generators"
import { LEAD_EXERCISES, LEAD_TRACKS, leadNoteSound, leadStepsInKey } from "@/features/solo/library"
import { pickDirections } from "@/features/solo/model"
import { degreeOf, keyDelta, parseKey, transposeKey } from "@/lib/music/harmony"
import { frequencyToMidi } from "@/lib/music/notes"
import { inScale, mod12, SCALES, type ScaleType } from "@/lib/music/scales"

const pcs = (list: { string: number; fret: number }[]) => list.map(pcAt)

describe("levadas: escada da mão direita", () => {
  it("nas levadas em pêndulo, ↓ cai nos passos pares e ↑ nos ímpares", () => {
    for (const id of PATTERN_ORDER) {
      const p = PATTERNS[id]
      if (!p.pendulum || (p.subdivision !== 2 && p.subdivision !== 4)) continue
      p.steps.forEach((step, i) => {
        if (step === "x" || step === "X" || step === "k") expect(i % 2, `${id} passo ${i}`).toBe(0)
        if (step === "u") expect(i % 2, `${id} passo ${i}`).toBe(1)
      })
    }
  })

  it("todas as levadas novas têm tempos × subdivisão passos", () => {
    for (const id of PATTERN_ORDER) {
      if (id === "acorde") continue
      const p = PATTERNS[id]
      expect(p.steps, id).toHaveLength(METERS[p.meter!].beatsPerBar * p.subdivision)
    }
  })

  it("movimento da mão: pêndulo em colcheias, semicolcheias e tercinas", () => {
    expect([0, 1, 2, 3].map((i) => handMotion(i, 2))).toEqual(["down", "up", "down", "up"])
    expect([0, 1, 2].map((i) => handMotion(i, 3))).toEqual(["down", null, "up"])
    expect(handMotion(5, 4)).toBe("up")
    expect(handMotion(0, 1)).toBe("down")
  })

  it("a trilha Mão direita começa no pulso, em BPM baixo, sem semicolcheias nos primeiros níveis", () => {
    const md = getTrack("mao-direita")!
    expect(md.levels).toHaveLength(8)
    const early = md.progressions.filter((p) => (p.level ?? 0) <= 3)
    for (const p of early) {
      expect(PATTERNS[p.patternId].subdivision, p.id).toBeLessThanOrEqual(2)
      expect(p.bpm.start).toBeLessThanOrEqual(60)
    }
    expect(md.progressions[0].patternId).toBe("seminimas")
  })

  it("Levadas ganhou os níveis brasileiros mantendo os ids antigos", () => {
    const lv = getTrack("levadas")!
    expect(lv.levels).toHaveLength(10)
    for (let level = 1; level <= 6; level++) for (let n = 1; n <= 4; n++) expect(lv.progressions.some((p) => p.id === `lv${level}-${n}`)).toBe(true)
    expect(lv.progressions.some((p) => p.patternId === "baiao")).toBe(true)
    expect(lv.progressions.some((p) => p.patternId === "bossa")).toBe(true)
  })

  it("acento soa mais forte e a pinça toca as agudas juntas", () => {
    const c = getChord("C")
    expect(soundForStep("X", c)).toMatchObject({ kind: "strum", accent: true, direction: "down" })
    expect(soundForStep("x", c)).toMatchObject({ accent: false })
    const pinch = soundForStep("p", c)!
    expect(pinch.kind).toBe("pinch")
    if (pinch.kind !== "pinch") return
    expect(pinch.frequencies.map((f) => Math.round(frequencyToMidi(f)))).toEqual([55, 60, 64])
    const withBass = soundForStep("P", c)!
    if (withBass.kind !== "pinch") throw new Error()
    expect(Math.round(frequencyToMidi(withBass.frequencies[0]))).toBe(48)
  })

  it("todo nível de todas as trilhas tem estágio válido", () => {
    const ids = STAGES.map((s) => s.id)
    for (const t of TRACKS) for (const l of t.levels) expect(ids).toContain(l.stage)
    for (const t of LEAD_TRACKS) for (const l of t.levels) expect(ids).toContain(l.stage)
  })
})

describe("escalas e braço", () => {
  it("pentatônica menor de Lá, desenho 1: casas 5–8, duas notas por corda", () => {
    const box = pentatonicShape("pentatonica-menor", 9, 1)
    expect(box.map((p) => p.fret)).toEqual([5, 8, 5, 7, 5, 7, 5, 7, 5, 8, 5, 8])
    expect(box.map((p) => p.string)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
  })

  it("Mi menor na primeira posição usa cordas soltas", () => {
    const box = pentatonicShape("pentatonica-menor", 4, 1)
    expect(box.map((p) => p.fret)).toEqual([0, 3, 0, 2, 0, 2, 0, 2, 0, 3, 0, 3])
  })

  it.each([1, 2, 3, 4, 5])("desenho %i da pentatônica: notas da escala, subindo em altura", (shape) => {
    for (const root of [0, 4, 7, 9]) {
      const box = pentatonicShape("pentatonica-menor", root, shape)
      expect(box).toHaveLength(12)
      for (const p of box) expect(inScale(pcAt(p), "pentatonica-menor", root)).toBe(true)
      const midis = box.map(midiAt)
      for (let i = 1; i < midis.length; i++) expect(midis[i]).toBeGreaterThan(midis[i - 1])
      for (const p of box) expect(p.fret).toBeGreaterThanOrEqual(0)
    }
  })

  it("escala maior de Sol em 3 notas por corda: o desenho clássico da casa 3", () => {
    const g = shapePositions("maior", 7, 1, 3)
    expect(g.map((p) => p.fret)).toEqual([3, 5, 7, 3, 5, 7, 4, 5, 7, 4, 5, 7, 5, 7, 8, 5, 7, 8])
  })

  it.each(Object.keys(SCALES) as ScaleType[])("%s: desenho de 3 notas por corda só com notas da escala", (type) => {
    const shape = shapePositions(type, 9, 1, SCALES[type].intervals.length >= 6 ? 3 : 2)
    for (const p of shape) expect(inScale(pcAt(p), type, 9)).toBe(true)
  })

  it("escala blues inclui a blue note (♭5) no desenho 1", () => {
    const blues = bluesShape(9)
    expect(pcs(blues)).toContain(3) // E♭ em Lá
    for (const p of blues) expect(inScale(pcAt(p), "blues", 9)).toBe(true)
  })

  it("geradores: sobe e desce, grupos e terças", () => {
    const list = [1, 2, 3, 4].map((fret) => ({ string: 0, fret }))
    expect(upDown(list).map((p) => p.fret)).toEqual([1, 2, 3, 4, 3, 2])
    expect(groups(list, 3).map((p) => p.fret)).toEqual([1, 2, 3, 2, 3, 4])
    expect(groupsUpDown(list, 3)).toHaveLength(12)
    expect(thirds(list).map((p) => p.fret)).toEqual([1, 3, 2, 4, 4, 2, 3, 1])
  })

  it("mudar de tom desloca o desenho sem sair do braço", () => {
    const box = pentatonicShape("pentatonica-menor", 9, 1)
    expect(keyShift(box, 9, 4)).toBe(-5) // Lá → Mi: casa 0
    expect(keyShift(box, 9, 11)).toBe(2) // Lá → Si: casa 7
  })
})

describe("exercícios de solo", () => {
  it("ids únicos e não colidem com as progressões", () => {
    const ids = LEAD_EXERCISES.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    const progressionIds = new Set(TRACKS.flatMap((t) => t.progressions.map((p) => p.id)))
    for (const id of ids) expect(progressionIds.has(id)).toBe(false)
  })

  it.each(LEAD_EXERCISES.map((e) => [e.id, e] as const))("%s: compassos inteiros, casas no braço, BPM coerente", (_id, e) => {
    expect(e.steps.length % (4 * e.subdivision)).toBe(0)
    expect(e.steps.some((s) => s !== null)).toBe(true)
    for (const s of e.steps) {
      if (!s) continue
      expect(s.string).toBeGreaterThanOrEqual(0)
      expect(s.string).toBeLessThanOrEqual(5)
      expect(s.fret).toBeGreaterThanOrEqual(0)
      expect(s.fret).toBeLessThanOrEqual(MAX_FRET)
    }
    expect(e.bpm.start).toBeLessThan(e.bpm.goal)
    expect(e.bpm.start).toBeGreaterThanOrEqual(30)
    // os móveis funcionam nas 12 tônicas
    if (e.movable)
      for (let d = 0; d < 12; d++) {
        const { steps } = leadStepsInKey(e, d)
        for (const s of steps) if (s) expect(s.fret).toBeGreaterThanOrEqual(0)
      }
  })

  it("cada nível das trilhas de solo tem pelo menos 3 exercícios", () => {
    for (const t of LEAD_TRACKS) {
      expect(t.levels).toHaveLength(8)
      for (const l of t.levels) expect(t.exercises.filter((e) => e.level === l.level).length).toBeGreaterThanOrEqual(3)
    }
  })

  it("palhetada alternada pula pausas e ligados", () => {
    const steps = [
      { string: 0, fret: 5 },
      { string: 0, fret: 7, tech: "h" as const },
      null,
      { string: 0, fret: 5 },
    ]
    expect(pickDirections(steps)).toEqual(["down", null, null, "up"])
  })

  it("bend soa um tom acima; ligado soa mais baixo", () => {
    const bend = leadNoteSound({ string: 3, fret: 7, tech: "b" })
    expect(Math.round(frequencyToMidi(bend.frequency))).toBe(55 + 9)
    expect(leadNoteSound({ string: 3, fret: 7, tech: "h" }).volume).toBeLessThan(leadNoteSound({ string: 3, fret: 7 }).volume)
  })

  it("mudar a tônica de Lá para Mi leva o exercício para a casa 0", () => {
    const e = LEAD_EXERCISES.find((x) => x.id === "es1-1")!
    const { steps } = leadStepsInKey(e, mod12(4 - 9))
    expect(Math.min(...steps.filter((s) => s).map((s) => s!.fret))).toBe(0)
  })
})

describe("tons e graus", () => {
  it("lê e muda tons", () => {
    expect(parseKey("F#m")).toEqual({ root: 6, minor: true })
    expect(transposeKey("G", 2)).toBe("A")
    expect(transposeKey("Am", 3)).toBe("Cm")
    expect(transposeKey("C", 10)).toBe("Bb")
    expect(keyDelta("G", "E")).toBe(-3)
  })

  it("graus no maior, no menor e emprestados", () => {
    const g = (id: string, key: string) => degreeOf(getChord(id), key)
    expect(["G", "D", "Em", "C"].map((c) => g(c, "G"))).toEqual(["I", "V", "vi", "IV"])
    expect(g("C", "D")).toBe("♭VII")
    expect(g("Dm7", "C")).toBe("ii7")
    expect(g("G7", "C")).toBe("V7")
    expect(g("Cmaj7", "C")).toBe("Imaj7")
    expect(["Am", "Dm", "E7", "C", "G"].map((c) => g(c, "Am"))).toEqual(["i", "iv", "V7", "III", "VII"])
  })

  it("transpõe preferindo acordes abertos", () => {
    expect(transposeMeasures([["G"], ["D"], ["Em"], ["C"]], 2)).toEqual([["A"], ["E"], ["bar-em-Fs"], ["D"]])
    expect(transposeChordId("Am", -4)).toBe("bar-em-F")
    // power chord mantém o desenho e fica perto da casa original
    expect(transposeChordId("pc-r6-E", 3)).toBe("pc-r6-G")
    // inversão sem desenho no tom novo vira o acorde sem o baixo
    expect(getChord(transposeChordId("D/F#", 1)).bass).toBeUndefined()
  })

  it("sugere capotraste quando o tom novo pede pestana", () => {
    // G D Em C em Lá♭ (um semitom acima de Sol) → capo 1 com os desenhos de Sol
    const capo = capoSuggestion([["G"], ["D"], ["Em"], ["C"]], 1)
    expect(capo).toEqual({ fret: 1, measures: [["G"], ["D"], ["Em"], ["C"]] })
    // em Lá tudo é aberto: sem sugestão
    expect(capoSuggestion([["G"], ["C"], ["D"]], 2)).toBeNull()
  })

  it("todos os acordes das trilhas de harmonia e improviso existem e os tons são válidos", () => {
    for (const id of ["harmonia", "improviso"] as const) {
      for (const p of getTrack(id)!.progressions) {
        expect(() => parseKey(p.key!)).not.toThrow()
        for (const m of p.measures) for (const c of m) expect(() => getChord(c)).not.toThrow()
      }
    }
    for (const p of getTrack("improviso")!.progressions) expect(p.scale).toBeDefined()
  })

  it("todos os exercícios com tom podem ir para os 12 tons", () => {
    for (const t of TRACKS)
      for (const p of t.progressions.filter((x) => x.key))
        for (let d = 1; d < 12; d++) for (const m of transposeMeasures(p.measures, d, p.tuning as "padrao")) for (const c of m) expect(() => getChord(c)).not.toThrow()
  })
})

describe("treino", () => {
  it("o clique some em compassos alternados", () => {
    expect([0, 1, 2, 3, 4, 5].map((b) => isGapBar(b, 2))).toEqual([false, false, true, true, false, false])
    expect(isGapBar(3, 0)).toBe(false)
    expect(isGapBar(-1, 2)).toBe(false)
  })

  it("Treino do dia: blocos e minutos por duração, começando pelos pendentes", () => {
    const empty = { bpms: {}, mastered: {} as Record<string, true> }
    const r15 = dailyRoutine(15, "2026-11-28", empty)
    expect(r15.map((b) => b.id)).toEqual(["tecnica", "ritmo", "escalas", "notas"])
    expect(r15.reduce((s, b) => s + b.minutes, 0)).toBe(15)
    const r30 = dailyRoutine(30, "2026-11-28", empty)
    expect(r30.reduce((s, b) => s + b.minutes, 0)).toBe(30)
    const r60 = dailyRoutine(60, "2026-11-28", empty)
    expect(r60.reduce((s, b) => s + b.minutes, 0)).toBe(60)
    expect(r30.find((b) => b.id === "ritmo")!.href).toBe("/progressoes/md1-1")
    expect(r30.find((b) => b.id === "tecnica")!.href).toBe("/solo/tc1-1")
    // exercício concluído → próximo
    const r = dailyRoutine(30, "2026-11-28", { bpms: { "md1-1": 200 }, mastered: {} })
    expect(r.find((b) => b.id === "ritmo")!.href).toBe("/progressoes/md1-2")
    // improviso e harmonia alternam por dia
    const a = dailyRoutine(30, "2026-11-28", empty).find((b) => b.id === "aplicar")!.name
    const b = dailyRoutine(30, "2026-11-29", empty).find((x) => x.id === "aplicar")!.name
    expect(a).not.toBe(b)
  })
})

describe("grafia dos acordes conforme o tom", () => {
  it("bemóis nos tons com bemol, sustenidos nos tons com sustenido", async () => {
    const { spellForKey } = await import("@/features/chords/transpose")
    const ab = spellForKey(getChord("bar-e-Gs"), "Ab")
    expect(ab.symbol).toBe("Ab")
    expect(ab.name).toBe("Lá♭ maior")
    expect(spellForKey(getChord("bar-am-Eb"), "B").symbol).toBe("D#m")
    expect(spellForKey(getChord("bar-e-Fs"), "B").symbol).toBe("F#")
    expect(spellForKey(getChord("G"), "Ab")).toBe(getChord("G"))
    expect(spellForKey(getChord("bar-e-Gs"), "C").symbol).toBe("G#")
  })
})
