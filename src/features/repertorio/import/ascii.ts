/**
 * Importa tablatura em texto — a que se copia de qualquer site:
 *
 *   e|-----------------|----0--------|
 *   B|-----3-----------|--1---1------|
 *   G|---2---2---------|-2-------2---|
 *   D|-0-------0-------|0------------|
 *   A|-----------------|-------------|
 *   E|-----------------|-------------|
 *
 * O texto não tem ritmo; ele é deduzido do espaço entre as notas (cada
 * compasso vira uma grade de semicolcheias). Linhas de acordes logo acima de
 * um sistema viram os nomes dos acordes. Técnicas reconhecidas: h p / \ b r ~
 * x e harmônico <12>.
 */
import { splitLength } from "../editor/ops"
import type { Beat, Measure, Note, Tech } from "../model"

export type AsciiResult = {
  measures: Measure[]
  /** afinação lida das etiquetas das cordas (E A D G B E…), da 6ª para a 1ª */
  labels: string[] | null
  warnings: string[]
}

const TAB_CHARS = /^[-–—0-9|:hpbrxv/\\~()<>.*^sStT=+ ]+$/
const CHORD_TOKEN = /^[A-G][#b♯♭]?(m|maj|min|dim|aug|sus|add|M)?[0-9]*(\([^)]*\))?(\/[A-G][#b♯♭]?)?$/

/** Separa a etiqueta da corda ("e|", "E ", "D#|") do resto da linha. */
function splitLabel(line: string): { label: string | null; body: string } {
  const m = /^\s*([A-Ga-g][#b]?)\s*([|:])?(.*)$/.exec(line)
  if (m && (m[2] || /^[-–—]/.test(m[3]))) return { label: m[1], body: (m[2] ? "|" : "") + m[3] }
  return { label: null, body: line.trim() }
}

function isTabLine(line: string) {
  const { body } = splitLabel(line)
  const dashes = (body.match(/[-–—]/g) ?? []).length
  return body.length >= 6 && dashes >= body.length * 0.35 && TAB_CHARS.test(body)
}

function isChordLine(line: string) {
  const tokens = line.trim().split(/\s+/).filter(Boolean)
  return tokens.length > 0 && tokens.every((t) => CHORD_TOKEN.test(t.replace(/[♯]/g, "#").replace(/[♭]/g, "b")))
}

type Event = { col: number; notes: Note[]; chord?: string }

const TECH_BEFORE: Record<string, Tech> = { h: "h", p: "p", "/": "s", "\\": "s", s: "s", S: "s", t: "t", T: "t" }

/** Lê um sistema (6 linhas) e devolve eventos por coluna e as colunas de barra. */
function readSystem(lines: string[], chordLine: string | null): { events: Event[]; bars: number[]; width: number } {
  const bodies = lines.map((l) => splitLabel(l).body.replace(/[–—]/g, "-"))
  const width = Math.max(...bodies.map((b) => b.length))
  const rows = bodies.map((b) => b.padEnd(width, "-"))
  // linha 0 do texto = 1ª corda (aguda) → corda 5 no modelo
  const byCol = new Map<number, Note[]>()

  rows.forEach((row, r) => {
    const s = 5 - r
    let c = 0
    while (c < row.length) {
      const ch = row[c]
      const harmonic = ch === "<" && /\d/.test(row[c + 1] ?? "")
      const start = harmonic ? c + 1 : c
      if (/\d/.test(row[start] ?? "") || row[start] === "x" || row[start] === "X") {
        let end = start
        let fret = 0
        let dead = false
        if (row[start] === "x" || row[start] === "X") {
          dead = true
          end = start + 1
        } else {
          while (end < row.length && /\d/.test(row[end]) && end - start < 2) end++
          fret = Number(row.slice(start, end))
          if (fret > 24) {
            // "57" sem traço no meio: duas notas coladas
            end = start + 1
            fret = Number(row[start])
          }
        }
        const note: Note = { s, f: fret }
        const before = row[start - 1 - (harmonic ? 1 : 0)]
        if (dead) note.t = "x"
        else if (harmonic) note.t = "hn"
        else if (before && TECH_BEFORE[before]) note.t = TECH_BEFORE[before]
        // depois da nota: bend, volta e vibrato
        let after = harmonic ? end + 1 : end
        if (row[after] === "b") {
          note.t = "b"
          note.b = 2
          after++
          while (/\d/.test(row[after] ?? "")) after++
          if (row[after] === "r") {
            note.t = "br"
            after++
            while (/\d/.test(row[after] ?? "")) after++
          }
        }
        if (row[after] === "~" || row[after] === "v") note.v = true
        const list = byCol.get(c) ?? []
        if (!list.some((n) => n.s === s)) list.push(note)
        byCol.set(c, list)
        c = Math.max(after, c + 1)
        continue
      }
      c++
    }
  })

  // barras: coluna com "|" na maioria das cordas
  const bars: number[] = []
  for (let c = 0; c < width; c++) {
    const count = rows.filter((row) => row[c] === "|").length
    if (count >= 4) bars.push(c)
  }

  // acordes: posição do nome na linha de cima (mesmo deslocamento da etiqueta)
  const chordAt = new Map<number, string>()
  if (chordLine) {
    const offset = lines[0].length - bodies[0].length
    const re = /\S+/g
    let m: RegExpExecArray | null
    while ((m = re.exec(chordLine))) chordAt.set(Math.max(0, m.index - offset), m[0].replace("♯", "#").replace("♭", "b"))
  }

  const cols = [...new Set([...byCol.keys(), ...chordAt.keys()])].sort((a, b) => a - b)
  const events: Event[] = cols.map((col) => ({
    col,
    notes: (byCol.get(col) ?? []).sort((a, b) => a.s - b.s),
    chord: chordAt.get(col),
  }))
  return { events, bars, width }
}

/** Grade de semicolcheias de um compasso: eventos → tempos com figuras. */
function measureFrom(events: Event[], start: number, end: number): Measure {
  const span = Math.max(1, end - start)
  const STEPS = 16
  const slots: { pos: number; e: Event }[] = []
  for (const e of events) {
    let pos = Math.round(((e.col - start) / span) * STEPS)
    pos = Math.max(0, Math.min(STEPS - 1, pos))
    const last = slots[slots.length - 1]
    if (last && pos <= last.pos) {
      if (last.pos >= STEPS - 1) {
        // sem espaço: junta as notas no mesmo tempo
        for (const n of e.notes) if (!last.e.notes.some((x) => x.s === n.s)) last.e.notes.push(n)
        continue
      }
      pos = last.pos + 1
    }
    slots.push({ pos, e })
  }
  const beats: Beat[] = []
  const lead = slots.length ? slots[0].pos : STEPS
  if (lead > 0) for (const p of splitLength(lead / 4)) beats.push({ ...p, n: [] })
  slots.forEach((slot, k) => {
    const next = k + 1 < slots.length ? slots[k + 1].pos : STEPS
    const parts = splitLength((next - slot.pos) / 4)
    parts.forEach((p, j) => {
      if (j === 0) {
        const beat: Beat = { ...p, n: slot.e.notes }
        if (slot.e.chord) beat.ch = slot.e.chord
        beats.push(beat)
      } else {
        // o resto do espaço: a nota continua soando
        beats.push({ ...p, n: [], lr: true })
      }
    })
  })
  return { beats: beats.length ? beats : [{ d: 1, n: [] }] }
}

export function parseAsciiTab(text: string): AsciiResult {
  const lines = text.replace(/\t/g, "  ").split(/\r?\n/)
  const warnings: string[] = []
  const measures: Measure[] = []
  let labels: string[] | null = null
  let skipped = 0

  let i = 0
  while (i < lines.length) {
    if (!isTabLine(lines[i])) {
      i++
      continue
    }
    let j = i
    while (j < lines.length && isTabLine(lines[j])) j++
    const block = lines.slice(i, j)
    if (block.length !== 6) {
      // 4 linhas (baixo) ou 7 cordas: fora
      skipped++
      i = j
      continue
    }
    if (!labels) {
      const found = block.map((l) => splitLabel(l).label)
      if (found.every(Boolean)) labels = (found as string[]).slice().reverse()
    }
    const above = i > 0 && isChordLine(lines[i - 1]) ? lines[i - 1] : null
    const { events, bars, width } = readSystem(block, above)

    // compassos: entre barras; sem barras, blocos de 32 colunas
    const cuts = bars.length >= 2 ? bars : bars.length === 1 ? [bars[0], width] : []
    if (cuts.length < 2) {
      for (let c = 0; c < width; c += 32) cuts.push(c)
      cuts.push(width)
    }
    if (cuts[cuts.length - 1] < width - 3) cuts.push(width)
    for (let k = 0; k + 1 < cuts.length; k++) {
      const a = cuts[k]
      const b = cuts[k + 1]
      if (b - a < 3) continue
      const inside = events.filter((e) => e.col > a && e.col < b)
      measures.push(measureFrom(inside, a + 1, b))
    }
    i = j
  }

  if (skipped) warnings.push(`${skipped} bloco(s) que não tinham 6 cordas ficaram de fora.`)
  if (measures.length === 0) warnings.push("Não encontrei tablatura no texto. Cole as 6 linhas das cordas (e|--- … E|---).")
  else warnings.push("O ritmo foi deduzido pelo espaçamento do texto: confira e ajuste as figuras no editor.")
  // tira compassos finais vazios
  while (measures.length > 1 && measures[measures.length - 1].beats.every((b) => b.n.length === 0)) measures.pop()
  return { measures, labels, warnings }
}

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/**
 * Afinação (MIDI) a partir das etiquetas, encaixando cada corda na oitava
 * mais perto da afinação padrão. null se não parecer uma afinação de guitarra.
 */
export function tuningFromLabels(labels: string[]): number[] | null {
  const standard = [40, 45, 50, 55, 59, 64]
  const out: number[] = []
  for (let s = 0; s < 6; s++) {
    const m = /^([A-Ga-g])([#b]?)$/.exec(labels[s])
    if (!m) return null
    const pc = (LETTER[m[1].toUpperCase()] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + 12) % 12
    let best = standard[s]
    let bestDiff = Infinity
    for (let midi = standard[s] - 7; midi <= standard[s] + 5; midi++) {
      if (midi % 12 === pc && Math.abs(midi - standard[s]) < bestDiff) {
        best = midi
        bestDiff = Math.abs(midi - standard[s])
      }
    }
    out.push(best)
  }
  return out
}
