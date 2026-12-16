import { describe, expect, it } from "vitest"

import { getChord } from "@/features/chords/catalog"
import { getPattern, PATTERNS } from "@/features/progressions/patterns"
import {
  copyMeasures,
  deleteMeasures,
  insertMeasure,
  moveRight,
  pasteMeasures,
  setFret,
  splitLength,
  strumMeasure,
  toggleTech,
} from "@/features/repertorio/editor/ops"
import { parseAsciiTab, tuningFromLabels } from "@/features/repertorio/import/ascii"
import { convertTrack, readAlphaTex } from "@/features/repertorio/import/guitarpro"
import {
  beatLength,
  buildTimeline,
  makeClock,
  measureState,
  newSong,
  noteNameAt,
  remapSync,
  restsFor,
  sectionsOf,
  STEMS,
  TECHS,
  type Measure,
  type Song,
} from "@/features/repertorio/model"
import { soundingMidi } from "@/features/repertorio/player/synth"
import { nearestRate, parseYouTubeId } from "@/features/repertorio/player/youtube"
import { parseSong, V_STEMS, V_TECHS } from "@/features/repertorio/validation"
import { layoutRows } from "@/features/repertorio/view/layout"

const song = (measures: Measure[], extra: Partial<Song> = {}): Song =>
  newSong({ title: "Teste", id: "teste-abc", measures, bpm: 120, ...extra })

const q4 = (frets: number[] = []): Measure => ({
  beats: [0, 1, 2, 3].map((k) => ({ d: 4 as const, n: frets[k] === undefined ? [] : [{ s: 0, f: frets[k] }] })),
})

describe("durações e compassos", () => {
  it("mede figuras, pontos e quiálteras em semínimas", () => {
    expect(beatLength({ d: 4 })).toBe(1)
    expect(beatLength({ d: 8, dot: true })).toBe(0.75)
    expect(beatLength({ d: 8, tup: 3 })).toBeCloseTo(1 / 3)
    expect(beatLength({ d: 16, tup: 6 })).toBeCloseTo(1 / 6)
    expect(beatLength({ d: 1 })).toBe(4)
  })

  it("diz se o compasso está completo", () => {
    expect(measureState(q4(), [4, 4])).toBe("ok")
    expect(measureState({ beats: [{ d: 2, n: [] }] }, [4, 4])).toBe("short")
    expect(measureState(q4(), [3, 4])).toBe("long")
    expect(measureState({ beats: [{ d: 4, dot: true, n: [] }, { d: 4, dot: true, n: [] }] }, [6, 8])).toBe("ok")
  })

  it("completa tempo vazio com pausas e divide comprimentos em figuras", () => {
    expect(restsFor(3).map((b) => b.d)).toEqual([2, 4])
    expect(splitLength(3)).toEqual([{ d: 2, dot: true }])
    expect(splitLength(1.25)).toEqual([{ d: 4 }, { d: 16 }])
  })
})

describe("linha do tempo e sincronia", () => {
  const s = song([q4([0, 1, 2, 3]), { ...q4(), bpm: 60 }, q4()])
  const tl = buildTimeline(s)

  it("calcula início de compassos e tempos com mudança de andamento", () => {
    expect(tl.measures.map((m) => m.q)).toEqual([0, 4, 8])
    expect(tl.measures[1].sec).toBe(2) // 4 semínimas a 120 BPM
    expect(tl.measures[2].sec).toBe(6) // mais 4 a 60 BPM
    expect(tl.totalSec).toBe(10)
    expect(tl.measures[0].beats[2].q).toBe(2)
  })

  it("sem sincronia, segue o andamento escrito (ida e volta)", () => {
    const clock = makeClock(tl)
    expect(clock.timeAt(4)).toBe(2)
    expect(clock.timeAt(6)).toBe(4)
    expect(clock.qAt(4)).toBeCloseTo(6)
  })

  it("com pontos, estica cada trecho até a gravação", () => {
    // a gravação tem 3 s de introdução e a banda toca o 1º compasso em 2,5 s
    const clock = makeClock(tl, [
      { m: 0, t: 3 },
      { m: 1, t: 5.5 },
    ])
    expect(clock.timeAt(0)).toBe(3)
    expect(clock.timeAt(2)).toBeCloseTo(4.25)
    expect(clock.timeAt(4)).toBeCloseTo(5.5)
    // depois do último ponto, segue no ritmo do último trecho (1,25×)
    expect(clock.timeAt(8)).toBeCloseTo(5.5 + 4 * 1.25)
    expect(clock.qAt(clock.timeAt(5.3))).toBeCloseTo(5.3)
    // antes do primeiro ponto (introdução da gravação), posição negativa
    expect(clock.qAt(0)).toBeLessThan(0)
  })

  it("ignora pontos fora de ordem", () => {
    const clock = makeClock(tl, [
      { m: 0, t: 2 },
      { m: 1, t: 1 },
    ])
    expect(clock.timeAt(4)).toBeCloseTo(4)
  })
})

describe("notas", () => {
  it("dá o nome da nota com capotraste", () => {
    const s = song([q4()])
    expect(noteNameAt(s.tuning, 0, { s: 0, f: 3 })).toBe("G")
    expect(noteNameAt(s.tuning, 2, { s: 5, f: 0 })).toBe("F#")
    expect(noteNameAt(s.tuning, 0, { s: 1, f: 1 }, true)).toBe("Bb")
  })

  it("o som da tab acompanha a transposição e soa o harmônico certo", () => {
    const o = { tuning: [40, 45, 50, 55, 59, 64], capo: 0, transpose: 1 }
    expect(soundingMidi({ s: 0, f: 3 }, o)).toBe(44)
    expect(soundingMidi({ s: 5, f: 12, t: "hn" }, { ...o, transpose: 0 })).toBe(76)
    expect(soundingMidi({ s: 5, f: 7, t: "hn" }, { ...o, transpose: 0 })).toBe(83)
  })

  it("lista as seções", () => {
    const ms = [{ ...q4(), sec: "Intro" }, q4(), { ...q4(), sec: "Solo" }, q4()]
    expect(sectionsOf(ms)).toEqual([
      { name: "Intro", from: 0, to: 1 },
      { name: "Solo", from: 2, to: 3 },
    ])
  })
})

describe("editor", () => {
  it("digita casas e técnicas", () => {
    let s = song([q4()])
    s = setFret(s, { m: 0, i: 0, s: 2 }, 7)
    s = setFret(s, { m: 0, i: 0, s: 1 }, 5)
    expect(s.measures[0].beats[0].n).toEqual([
      { s: 1, f: 5 },
      { s: 2, f: 7 },
    ])
    s = toggleTech(s, { m: 0, i: 0, s: 2 }, "b")
    expect(s.measures[0].beats[0].n[1]).toEqual({ s: 2, f: 7, t: "b", b: 2 })
    s = toggleTech(s, { m: 0, i: 0, s: 2 }, "b")
    expect(s.measures[0].beats[0].n[1]).toEqual({ s: 2, f: 7 })
  })

  it("andar para a direita completa o compasso e depois cria outro", () => {
    let s = song([{ beats: [{ d: 4, n: [] }] }])
    let sel = { m: 0, i: 0, s: 0 }
    for (let k = 0; k < 3; k++) ({ song: s, sel } = moveRight(s, sel))
    expect(s.measures[0].beats).toHaveLength(4)
    ;({ song: s, sel } = moveRight(s, sel))
    expect(s.measures).toHaveLength(2)
    expect(sel).toEqual({ m: 1, i: 0, s: 0 })
    expect(measureState(s.measures[1], [4, 4])).toBe("ok")
  })

  it("copia, cola e apaga compassos levando a sincronia junto", () => {
    let s = song([{ ...q4([1]), sec: "A" }, q4([2]), q4([3])], { sync: [{ m: 0, t: 1 }, { m: 2, t: 5 }] })
    s = pasteMeasures(s, 2, copyMeasures(s, 0, 0))
    expect(s.measures).toHaveLength(4)
    expect(s.measures[3].sec).toBe("A")
    s = deleteMeasures(s, 0, 1)
    expect(s.measures[0].beats[0].n[0].f).toBe(3)
    expect(s.measures[0].sec).toBe("A") // a seção passa para o seguinte
    expect(s.sync).toEqual([{ m: 0, t: 5 }])
    s = insertMeasure(s, 0, 8)
    expect(s.measures[0].beats).toHaveLength(8)
  })

  it("escreve acorde + levada como tab", () => {
    const m = strumMeasure(getChord("Em"), getPattern("colcheias"), [4, 4])
    expect(m.beats).toHaveLength(8)
    expect(m.beats[0].ch).toBe("Em")
    expect(m.beats[0].st).toBe("d")
    expect(m.beats[0].n.map((n) => n.f)).toEqual([0, 2, 2, 0, 0, 0])
    expect(measureState(m, [4, 4])).toBe("ok")

    const one = strumMeasure(getChord("Em"), getPattern("acorde"), [3, 4])
    expect(one.beats).toHaveLength(1)
    expect(one.beats[0]).toMatchObject({ d: 2, dot: true })
  })

  it("todas as levadas geram compassos completos", () => {
    for (const p of Object.values(PATTERNS)) {
      const ts: [number, number] = p.meter === "3/4" ? [3, 4] : p.meter === "6/8" ? [6, 8] : [4, 4]
      const m = strumMeasure(getChord("G"), p, ts)
      expect(measureState(m, ts), p.id).toBe("ok")
      expect(() => parseSong(song([m], { ts }))).not.toThrow()
    }
  })
})

describe("importar tab em texto", () => {
  const text = `
Intro
   Am                C
e|-----------------|-0---------------|
B|-----1-----------|---1---1---------|
G|---2---2---------|-----0-----------|
D|-2-------2-------|-----------------|
A|-0---------------|-3---------------|
E|-----------------|-----------------|

e|-------5h7-7b9r7-|-12~-------------|
B|-----------------|---------<12>----|
G|-5/7-------------|-----------------|
D|-----------------|-----x-----------|
A|-----------------|-----------------|
E|-----------------|-----------------|
`

  it("lê compassos, notas, acordes e técnicas", () => {
    const r = parseAsciiTab(text)
    expect(r.measures).toHaveLength(4)
    expect(r.labels).toEqual(["E", "A", "D", "G", "B", "e"])
    const first = r.measures[0].beats.filter((b) => b.n.length)
    expect(first[0].n).toEqual([{ s: 1, f: 0 }, { s: 2, f: 2 }])
    expect(r.measures[0].beats.find((b) => b.ch)?.ch).toBe("Am")
    expect(r.measures[1].beats.find((b) => b.ch)?.ch).toBe("C")

    const lead = r.measures[2].beats.flatMap((b) => b.n)
    expect(lead).toContainEqual({ s: 3, f: 7, t: "s" })
    expect(lead).toContainEqual({ s: 5, f: 7, t: "h" })
    expect(lead).toContainEqual({ s: 5, f: 7, t: "br", b: 2 })
    const last = r.measures[3].beats.flatMap((b) => b.n)
    expect(last).toContainEqual({ s: 5, f: 12, v: true })
    expect(last).toContainEqual({ s: 4, f: 12, t: "hn" })
    expect(last).toContainEqual({ s: 2, f: 0, t: "x" })
  })

  it("cada compasso importado fecha o 4/4 e passa na validação", () => {
    const r = parseAsciiTab(text)
    for (const m of r.measures) expect(measureState(m, [4, 4])).toBe("ok")
    expect(() => parseSong(song(r.measures))).not.toThrow()
  })

  it("avisa quando não acha tab", () => {
    const r = parseAsciiTab("só a letra da música\nsem tablatura")
    expect(r.measures).toHaveLength(0)
    expect(r.warnings[0]).toContain("Não encontrei")
  })

  it("deduz a afinação pelas etiquetas", () => {
    expect(tuningFromLabels(["E", "A", "D", "G", "B", "e"])).toEqual([40, 45, 50, 55, 59, 64])
    expect(tuningFromLabels(["D", "A", "D", "G", "B", "E"])).toEqual([38, 45, 50, 55, 59, 64])
    expect(tuningFromLabels(["Eb", "Ab", "Db", "Gb", "Bb", "Eb"])).toEqual([39, 44, 49, 54, 58, 63])
  })
})

describe("importar Guitar Pro (via alphaTab)", () => {
  const tex = String.raw`\title "Riff" \artist "Banda" \tempo 100
\track "Guitarra"
\tuning (d4 a3 f3 c3 g2 c2)
\section "Intro"
3.6.8 5.6.8 7.5{b (0 4)}.8 0.1.8 (0.1 0.2 1.3).4{ch "Am"} r.4 |
\ts (3 4)
\section "Verso"
12.1{v nh}.8 5.3{x}.16 5.4.16 3.2.4{d} 7.4{sl}.4 9.4.4 |
\tempo 140
3.6.2.`

  it("lê título, pistas, seções e converte o trecho escolhido", async () => {
    const loaded = await readAlphaTex(tex)
    expect(loaded.title).toBe("Riff")
    expect(loaded.tracks[0]).toMatchObject({ usable: true, strings: 6 })
    expect(loaded.sections.map((s) => s.name)).toEqual(["Intro", "Verso"])

    const r = convertTrack(loaded, 0, 0, 2)
    expect(r.tuning).toEqual([36, 43, 48, 53, 57, 62])
    expect(r.bpm).toBe(100)
    expect(r.measures[0].sec).toBe("Intro")
    expect(r.measures[0].beats[0].n).toEqual([{ s: 0, f: 3 }])
    expect(r.measures[0].beats[2].n[0]).toEqual({ s: 1, f: 7, t: "b", b: 2 })
    expect(r.measures[0].beats[4]).toMatchObject({ d: 4, ch: "Am" })
    expect(r.measures[0].beats[5].n).toEqual([])
    expect(r.measures[1]).toMatchObject({ sec: "Verso", ts: [3, 4] })
    expect(r.measures[1].beats[0].n[0]).toEqual({ s: 5, f: 12, t: "hn", v: true })
    expect(r.measures[1].beats[1].n[0]).toMatchObject({ t: "x" })
    expect(r.measures[1].beats[3]).toMatchObject({ dot: true })
    expect(r.measures[1].beats[5].n[0]).toEqual({ s: 2, f: 9, t: "s" })
    expect(r.measures[2].bpm).toBe(140)
    expect(() => parseSong(song(r.measures, { tuning: r.tuning, ts: r.ts }))).not.toThrow()
  })

  it("recorta só os compassos pedidos", async () => {
    const r = convertTrack(await readAlphaTex(tex), 0, 1, 1)
    expect(r.measures).toHaveLength(1)
    expect(r.ts).toEqual([3, 4])
    expect(r.measures[0].ts).toBeUndefined()
  })
})

describe("validação", () => {
  it("as listas do validador batem com as do modelo", () => {
    expect([...V_TECHS]).toEqual([...TECHS])
    expect([...V_STEMS]).toEqual([...STEMS])
  })

  it("recusa duas notas na mesma corda e casas fora do braço", () => {
    expect(() => parseSong(song([{ beats: [{ d: 1, n: [{ s: 0, f: 1 }, { s: 0, f: 2 }] }] }]))).toThrow("mesma corda")
    expect(() => parseSong(song([{ beats: [{ d: 1, n: [{ s: 0, f: 30 }] }] }]))).toThrow("casa")
    expect(() => parseSong({ ...song([q4()]), id: "../x" })).toThrow("Identificador")
  })

  it("aceita YouTube só com id válido", () => {
    expect(parseSong(song([q4()], { audio: { kind: "youtube", videoId: "dQw4w9WgXcQ" } })).audio).toEqual({
      kind: "youtube",
      videoId: "dQw4w9WgXcQ",
    })
    expect(() => parseSong(song([q4()], { audio: { kind: "youtube", videoId: "javascript:" } }))).toThrow()
  })
})

describe("YouTube", () => {
  it("entende os formatos de link", () => {
    for (const link of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30",
      "youtu.be/dQw4w9WgXcQ",
      "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "dQw4w9WgXcQ",
    ])
      expect(parseYouTubeId(link), link).toBe("dQw4w9WgXcQ")
    expect(parseYouTubeId("https://vimeo.com/123")).toBeNull()
  })

  it("escolhe a velocidade mais próxima que o YouTube aceita", () => {
    expect(nearestRate(0.7, [0.25, 0.5, 0.75, 1])).toBe(0.75)
  })
})

describe("diagramação", () => {
  it("quebra em linhas que cabem na largura e cobre todos os compassos", () => {
    const s = song(Array.from({ length: 20 }, () => q4([1, 2, 3, 4])))
    const rows = layoutRows(s, 900)
    expect(rows.length).toBeGreaterThan(1)
    expect(rows.flatMap((r) => r.measures.map((m) => m.index))).toEqual(s.measures.map((_, i) => i))
    for (const r of rows.slice(0, -1)) expect(r.width).toBeLessThanOrEqual(900 + 1)
    // tempos em ordem dentro do compasso
    for (const m of rows[0].measures) for (let k = 1; k < m.beats.length; k++) expect(m.beats[k].x).toBeGreaterThan(m.beats[k - 1].x)
  })
})

describe("trocar pista ou trecho", () => {
  it("a sincronia acompanha o compasso de origem", () => {
    const sync = [
      { m: 0, t: 1 },
      { m: 4, t: 9 },
      { m: 8, t: 17 },
    ]
    expect(remapSync(sync, 0, 10)).toEqual(sync)
    // trecho novo começa 4 compassos depois: o compasso 4 vira o 0
    expect(remapSync(sync, 4, 10)).toEqual([
      { m: 0, t: 9 },
      { m: 4, t: 17 },
    ])
    expect(remapSync(sync, 0, 5)).toEqual([sync[0], sync[1]])
    expect(remapSync(sync, 20, 5)).toBeUndefined()
    expect(remapSync(undefined, 0, 5)).toBeUndefined()
  })

  it("guarda de onde veio a tab e valida", () => {
    const source = { kind: "gp" as const, name: "musica.gp5", track: 2, trackName: "Guitarra 2", from: 3, to: 10 }
    expect(parseSong(song([q4()], { source })).source).toEqual(source)
    expect(() => parseSong(song([q4()], { source: { ...source, to: 2 } }))).toThrow()
    expect(parseSong(song([q4()])).source).toBeUndefined()
  })
})
