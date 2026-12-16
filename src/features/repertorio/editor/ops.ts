/**
 * Operações do editor de tablatura. Todas puras: recebem a música e devolvem
 * uma nova (o desfazer/refazer guarda as versões). Testadas em
 * src/__tests__/repertorio.test.ts.
 */
import { upStrokeStrings } from "@/lib/audio/pluck"
import type { Chord } from "@/features/chords/chords"
import type { Pattern, Step } from "@/features/progressions/patterns"

import {
  beatLength,
  DURS,
  emptyMeasure,
  measureCapacity,
  measureFill,
  restsFor,
  timeSigs,
  type Beat,
  type Dur,
  type Measure,
  type Note,
  type Song,
  type Tech,
  type TimeSig,
  type Tuplet,
} from "../model"
import type { Selection } from "../view/TabSheet"

const EPS = 1e-6

function withMeasures(song: Song, measures: Measure[]): Song {
  return { ...song, measures }
}

function updateBeat(song: Song, m: number, i: number, fn: (b: Beat) => Beat): Song {
  const measures = song.measures.map((measure, mi) =>
    mi !== m ? measure : { ...measure, beats: measure.beats.map((b, bi) => (bi === i ? fn(b) : b)) }
  )
  return withMeasures(song, measures)
}

function updateMeasure(song: Song, m: number, fn: (measure: Measure) => Measure): Song {
  return withMeasures(
    song,
    song.measures.map((measure, mi) => (mi === m ? fn(measure) : measure))
  )
}

export const beatAt = (song: Song, sel: Pick<Selection, "m" | "i">): Beat | undefined => song.measures[sel.m]?.beats[sel.i]

export const noteAt = (song: Song, sel: Selection): Note | undefined => beatAt(song, sel)?.n.find((n) => n.s === sel.s)

/** Põe (ou troca) a casa na corda selecionada. */
export function setFret(song: Song, sel: Selection, fret: number): Song {
  const f = Math.max(0, Math.min(24, Math.round(fret)))
  return updateBeat(song, sel.m, sel.i, (b) => {
    const old = b.n.find((n) => n.s === sel.s)
    const note: Note = old ? { ...old, f } : { s: sel.s, f }
    if (note.tie) delete note.tie
    return { ...b, n: [...b.n.filter((n) => n.s !== sel.s), note].sort((a, c) => a.s - c.s) }
  })
}

export function removeNote(song: Song, sel: Selection): Song {
  return updateBeat(song, sel.m, sel.i, (b) => ({ ...b, n: b.n.filter((n) => n.s !== sel.s) }))
}

/** Liga/desliga uma técnica na nota selecionada (b/br começam com bend de 1 tom). */
export function toggleTech(song: Song, sel: Selection, tech: Tech): Song {
  return updateBeat(song, sel.m, sel.i, (b) => ({
    ...b,
    n: b.n.map((n) => {
      if (n.s !== sel.s) return n
      const next: Note = { ...n }
      if (n.t === tech) {
        delete next.t
        delete next.b
      } else {
        next.t = tech
        if (tech === "b" || tech === "br") next.b = n.b ?? 2
        else delete next.b
      }
      return next
    }),
  }))
}

/** Bend: 1 = ½ tom, 2 = 1 tom… gira entre os valores. */
export function cycleBend(song: Song, sel: Selection): Song {
  return updateBeat(song, sel.m, sel.i, (b) => ({
    ...b,
    n: b.n.map((n) => (n.s === sel.s && (n.t === "b" || n.t === "br") ? { ...n, b: ((n.b ?? 2) % 4) + 1 } : n)),
  }))
}

export function toggleNoteFlag(song: Song, sel: Selection, flag: "v" | "tie"): Song {
  return updateBeat(song, sel.m, sel.i, (b) => ({
    ...b,
    n: b.n.map((n) => {
      if (n.s !== sel.s) return n
      const next = { ...n }
      if (next[flag]) delete next[flag]
      else next[flag] = true
      return next
    }),
  }))
}

export function toggleBeatFlag(song: Song, sel: Selection, flag: "pm" | "lr" | "dot"): Song {
  return updateBeat(song, sel.m, sel.i, (b) => {
    const next = { ...b }
    if (next[flag]) delete next[flag]
    else next[flag] = true
    return next
  })
}

export function setStroke(song: Song, sel: Selection, st: "d" | "u" | null): Song {
  return updateBeat(song, sel.m, sel.i, (b) => {
    const next = { ...b }
    if (!st || next.st === st) delete next.st
    else next.st = st
    return next
  })
}

export function setTuplet(song: Song, sel: Selection, tup: Tuplet | null): Song {
  return updateBeat(song, sel.m, sel.i, (b) => {
    const next = { ...b }
    if (!tup || next.tup === tup) delete next.tup
    else next.tup = tup
    return next
  })
}

/** Figura mais curta (+1) ou mais longa (−1). */
export function stepDuration(song: Song, sel: Selection, delta: 1 | -1): Song {
  return updateBeat(song, sel.m, sel.i, (b) => {
    const idx = DURS.indexOf(b.d) + delta
    return idx < 0 || idx >= DURS.length ? b : { ...b, d: DURS[idx] }
  })
}

export function setDuration(song: Song, sel: Selection, d: Dur): Song {
  return updateBeat(song, sel.m, sel.i, (b) => ({ ...b, d }))
}

export function setBeatText(song: Song, sel: Selection, field: "ch" | "ly" | "tx", value: string, cid?: string): Song {
  return updateBeat(song, sel.m, sel.i, (b) => {
    const next = { ...b }
    const text = field === "ly" ? value : value.trim()
    if (text.trim()) next[field] = text
    else delete next[field]
    if (field === "ch") {
      if (cid && text.trim()) next.cid = cid
      else delete next.cid
    }
    return next
  })
}

/** Um tempo vazio (pausa) com a figura dada. */
const rest = (d: Dur, extra?: Partial<Beat>): Beat => ({ d, n: [], ...extra })

/** Compasso novo cheio de pausas na figura atual (para ir digitando). */
export function blankMeasure(ts: TimeSig, d: Dur = 8): Measure {
  const len = 4 / d
  const cap = measureCapacity(ts)
  const count = Math.floor(cap / len + EPS)
  if (count < 1 || Math.abs(count * len - cap) > EPS) return emptyMeasure(ts)
  return { beats: Array.from({ length: count }, () => rest(d)) }
}

export function insertBeat(song: Song, sel: Pick<Selection, "m" | "i">, after = true): Song {
  return updateMeasure(song, sel.m, (measure) => {
    const base = measure.beats[sel.i]
    const beats = [...measure.beats]
    beats.splice(sel.i + (after ? 1 : 0), 0, rest(base?.d ?? 8, base?.tup ? { tup: base.tup } : undefined))
    return { ...measure, beats: beats.slice(0, 128) }
  })
}

/** Apaga o tempo; se o compasso ficar vazio, fica uma pausa no lugar. */
export function deleteBeat(song: Song, sel: Pick<Selection, "m" | "i">): Song {
  const ts = timeSigs(song)[sel.m]
  return updateMeasure(song, sel.m, (measure) => {
    const beats = measure.beats.filter((_, i) => i !== sel.i)
    return { ...measure, beats: beats.length ? beats : emptyMeasure(ts).beats }
  })
}

export function insertMeasure(song: Song, at: number, d: Dur = 8): Song {
  const ts = timeSigs(song)[Math.min(at, song.measures.length - 1)] ?? song.ts
  const measures = [...song.measures]
  measures.splice(at, 0, blankMeasure(ts, d))
  return withMeasures(song, measures.slice(0, 2000))
}

/** Apaga compassos (de `from` a `to`); a música sempre fica com pelo menos um. */
export function deleteMeasures(song: Song, from: number, to: number): Song {
  const measures = song.measures.filter((_, i) => i < from || i > to)
  if (measures.length === 0) return withMeasures(song, [emptyMeasure(song.ts)])
  // a seção e a fórmula do primeiro apagado passam para o seguinte, se ele não tiver
  const first = song.measures[from]
  const next = measures[from]
  if (next && first) {
    const carried: Measure = { ...next }
    if (first.sec && !next.sec) carried.sec = first.sec
    if (first.ts && !next.ts) carried.ts = first.ts
    measures[from] = carried
  }
  const removed = to - from + 1
  const sync = song.sync
    ?.filter((p) => p.m < from || p.m > to)
    .map((p) => (p.m > to ? { ...p, m: p.m - removed } : p))
  return { ...song, measures, sync: sync?.length ? sync : undefined }
}

/** Cópia profunda de compassos (para a área de transferência do editor). */
export function copyMeasures(song: Song, from: number, to: number): Measure[] {
  return structuredClone(song.measures.slice(from, to + 1))
}

/** Cola compassos depois de `after` (a seção do primeiro colado não duplica o nome se já houver). */
export function pasteMeasures(song: Song, after: number, clip: Measure[]): Song {
  const measures = [...song.measures]
  measures.splice(after + 1, 0, ...structuredClone(clip))
  return withMeasures(song, measures.slice(0, 2000))
}

export function setSection(song: Song, m: number, name: string): Song {
  return updateMeasure(song, m, (measure) => {
    const next = { ...measure }
    const text = name.trim().slice(0, 40)
    if (text) next.sec = text
    else delete next.sec
    return next
  })
}

export function setMeasureTs(song: Song, m: number, ts: TimeSig | null): Song {
  if (m === 0) return ts ? { ...song, ts, measures: song.measures.map((mm, i) => (i === 0 ? { ...mm, ts: undefined } : mm)) } : song
  return updateMeasure(song, m, (measure) => {
    const next = { ...measure }
    if (ts) next.ts = ts
    else delete next.ts
    return next
  })
}

export function setMeasureBpm(song: Song, m: number, bpm: number | null): Song {
  if (m === 0 && bpm) return { ...song, bpm }
  return updateMeasure(song, m, (measure) => {
    const next = { ...measure }
    if (bpm) next.bpm = bpm
    else delete next.bpm
    return next
  })
}

// ---------------------------------------------------------------- navegação

/**
 * Anda um tempo para a direita. No fim do compasso: se ainda falta tempo,
 * cria uma pausa (na mesma figura, ou no que couber); se está cheio, vai para
 * o próximo compasso (criando um, no fim da música).
 */
export function moveRight(song: Song, sel: Selection): { song: Song; sel: Selection } {
  const measure = song.measures[sel.m]
  if (sel.i + 1 < measure.beats.length) return { song, sel: { ...sel, i: sel.i + 1 } }
  const ts = timeSigs(song)[sel.m]
  const missing = measureCapacity(ts) - measureFill(measure)
  if (missing > EPS) {
    const current = measure.beats[sel.i]
    const fits = beatLength(current) <= missing + EPS
    const add: Beat = fits ? rest(current.d, current.tup ? { tup: current.tup } : undefined) : restsFor(missing)[0]
    const next = updateMeasure(song, sel.m, (mm) => ({ ...mm, beats: [...mm.beats, add] }))
    return { song: next, sel: { ...sel, i: sel.i + 1 } }
  }
  if (sel.m + 1 < song.measures.length) return { song, sel: { ...sel, m: sel.m + 1, i: 0 } }
  const d = measure.beats[sel.i]?.d ?? 8
  return { song: insertMeasure(song, song.measures.length, d), sel: { ...sel, m: sel.m + 1, i: 0 } }
}

export function moveLeft(song: Song, sel: Selection): Selection {
  if (sel.i > 0) return { ...sel, i: sel.i - 1 }
  if (sel.m > 0) return { ...sel, m: sel.m - 1, i: song.measures[sel.m - 1].beats.length - 1 }
  return sel
}

// ---------------------------------------------------------------- acorde + levada

/**
 * Figura (e quiáltera) de um passo da levada pelo tamanho real dele em
 * semínimas. No 6/8 o passo é uma colcheia de verdade (o app de progressões
 * conta o 6/8 como dois tempos de tercina; na tab, escreve-se colcheia).
 */
function stepDur(stepLen: number): { d: Dur; tup?: Tuplet } {
  const near = (x: number) => Math.abs(stepLen - x) < EPS
  if (near(1)) return { d: 4 }
  if (near(0.5)) return { d: 8 }
  if (near(1 / 3)) return { d: 8, tup: 3 }
  if (near(1 / 6)) return { d: 16, tup: 6 }
  if (near(0.125)) return { d: 32 }
  return { d: 16 }
}

/** Divide `q` semínimas em figuras escritas (com ponto quando dá), da maior para a menor. */
export function splitLength(q: number): { d: Dur; dot?: true }[] {
  const out: { d: Dur; dot?: true }[] = []
  let left = q
  for (const d of DURS) {
    const len = 4 / d
    if (left + EPS >= len * 1.5 && d < 32) {
      out.push({ d, dot: true })
      left -= len * 1.5
    }
    while (left + EPS >= len) {
      out.push({ d })
      left -= len
    }
    if (left < EPS) break
  }
  return out
}

function notesForStep(step: Step, chord: Chord): { n: Note[]; st?: "d" | "u"; pm?: true } | null {
  const sounding: Note[] = chord.frets.flatMap((f, s) => (f === null ? [] : [{ s, f }]))
  if (!sounding.length) return null
  switch (step) {
    case "x":
    case "X":
      return { n: sounding, st: "d" }
    case "m":
      return { n: sounding, st: "d", pm: true }
    case "u":
      return { n: upStrokeStrings(sounding).sort((a, b) => a.s - b.s), st: "u" }
    case "n":
      return { n: upStrokeStrings(sounding).sort((a, b) => a.s - b.s), st: "u", pm: true }
    case "k":
      return { n: sounding.map((n) => ({ ...n, t: "x" as const })), st: "d" }
    case "b":
      return { n: [sounding[0]] }
    case "p":
      return { n: sounding.slice(-3) }
    case "P":
      return { n: sounding.length > 3 ? [sounding[0], ...sounding.slice(-3)] : sounding }
    case "-":
      return null
    default: {
      const target = 6 - Number(step)
      const exact = sounding.find((n) => n.s === target)
      return { n: [exact ?? sounding[Math.max(0, sounding.length - Number(step))]] }
    }
  }
}

/**
 * Escreve um compasso inteiro a partir de um acorde e de uma levada: cada
 * palhetada vira um tempo com as notas do acorde e a seta ↓/↑. Os "-" (não
 * palhetar) prolongam a palhetada anterior. O nome do acorde vai no primeiro tempo.
 */
export function strumMeasure(chord: Chord, pattern: Pattern, ts: TimeSig): Measure {
  const cap = measureCapacity(ts)
  if (pattern.steps.length === 0) {
    // "uma por acorde": uma palhetada que dura o compasso
    const parts = splitLength(cap)
    const sounding: Note[] = chord.frets.flatMap((f, s) => (f === null ? [] : [{ s, f }]))
    return {
      beats: parts.map((p, k) => ({
        ...p,
        n: k === 0 ? sounding : sounding.map((n) => ({ ...n, tie: true as const })),
        ...(k === 0 ? { st: "d" as const, ch: chord.symbol, cid: chord.id } : {}),
      })),
    }
  }
  const stepLen = cap / pattern.steps.length
  const { d, tup } = stepDur(stepLen)
  const beats: Beat[] = []
  // sem quiáltera, junta os "-" na palhetada anterior (figuras maiores, como se escreve)
  const runs: { step: Step; len: number }[] = []
  for (const step of pattern.steps) {
    const last = runs[runs.length - 1]
    if (step === "-" && last && !tup) last.len += stepLen
    else runs.push({ step, len: stepLen })
  }
  for (const run of runs) {
    const sound = notesForStep(run.step, chord)
    if (tup) {
      beats.push(sound ? { d, tup, ...sound } : { d, tup, n: [], lr: true })
      continue
    }
    const parts = splitLength(run.len)
    parts.forEach((p, k) => {
      if (!sound) beats.push({ ...p, n: [], lr: true })
      else if (k === 0) beats.push({ ...p, ...sound })
      else beats.push({ ...p, n: sound.n.map((n) => ({ ...n, tie: true as const })) })
    })
  }
  if (beats.length) {
    beats[0] = { ...beats[0], ch: chord.symbol, cid: chord.id }
  }
  return { beats }
}

/** Troca o conteúdo do compasso mantendo seção, fórmula e andamento. */
export function replaceMeasureBeats(song: Song, m: number, beats: Beat[]): Song {
  return updateMeasure(song, m, (measure) => ({ ...measure, beats }))
}
