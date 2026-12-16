/**
 * Importa Guitar Pro (.gp3 .gp4 .gp5 .gpx .gp), MusicXML e alphaTex com o
 * alphaTab — só a leitura do arquivo (o desenho é nosso). A biblioteca é
 * carregada sob demanda, quando o usuário escolhe um arquivo.
 *
 * Convenções do alphaTab: corda 1 = a mais grave; afinação listada da aguda
 * para a grave; bend em quartos de tom (4 = um tom).
 */
import type { model } from "@coderline/alphatab"

import { DURS, type Beat, type Dur, type Measure, type Note, type Song, type TimeSig, type Tuplet } from "../model"

type Score = model.Score
type ATBeat = model.Beat
type ATNote = model.Note

export type ImportedTrack = {
  index: number
  name: string
  strings: number
  bars: number
  /** pista de bateria ou com cordas ≠ 6 não entra */
  usable: boolean
  reason?: string
}

export type LoadedScore = {
  score: Score
  title: string
  artist: string
  tempo: number
  bars: number
  tracks: ImportedTrack[]
  sections: { name: string; bar: number }[]
}

export async function readScoreFile(bytes: Uint8Array): Promise<LoadedScore> {
  const alphaTab = await import("@coderline/alphatab")
  let score: Score
  try {
    score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes)
  } catch {
    throw new Error("Não consegui ler esse arquivo. Formatos aceitos: Guitar Pro (gp3, gp4, gp5, gpx, gp) e MusicXML.")
  }
  return describeScore(score)
}

/** Para testes e para a importação de alphaTex colado. */
export async function readAlphaTex(tex: string): Promise<LoadedScore> {
  const alphaTab = await import("@coderline/alphatab")
  return describeScore(alphaTab.importer.ScoreLoader.loadAlphaTex(tex))
}

function describeScore(score: Score): LoadedScore {
  const tracks: ImportedTrack[] = score.tracks.map((t) => {
    const staff = t.staves[0]
    const strings = staff?.stringTuning.tunings.length ?? 0
    const percussion = Boolean(staff?.isPercussion)
    return {
      index: t.index,
      name: t.name || `Pista ${t.index + 1}`,
      strings,
      bars: staff?.bars.length ?? 0,
      usable: !percussion && strings === 6,
      reason: percussion ? "bateria" : strings !== 6 ? `${strings} cordas` : undefined,
    }
  })
  return {
    score,
    title: score.title,
    artist: score.artist,
    tempo: Math.round(score.tempo) || 90,
    bars: score.masterBars.length,
    tracks,
    sections: score.masterBars.flatMap((mb) => {
      const name = sectionName(mb.section)
      return name ? [{ name, bar: mb.index }] : []
    }),
  }
}

function sectionName(section: model.Section | null): string | undefined {
  const name = (section?.text || section?.marker || "").trim()
  return name ? name.slice(0, 40) : undefined
}

function durOf(beat: ATBeat): Dur {
  const d = beat.duration as number
  if (d <= 1) return 1
  return (DURS.find((x) => x >= d) ?? 32) as Dur
}

function tupletOf(beat: ATBeat): Tuplet | undefined {
  const n = beat.tupletNumerator
  const den = beat.tupletDenominator
  if (n === 3 && den === 2) return 3
  if ((n === 5 || n === 6 || n === 7) && den === 4) return n
  return undefined
}

function noteOf(n: ATNote, strings: number): Note | null {
  const s = n.string - 1
  if (s < 0 || s >= strings) return null
  const note: Note = { s, f: Math.max(0, Math.min(24, n.fret)) }
  if (n.isDead) note.t = "x"
  else if (n.harmonicType === 1) note.t = "hn"
  else if (n.isLeftHandTapped || n.beat.tap) note.t = "t"
  else if (n.hammerPullOrigin) note.t = n.fret >= n.hammerPullOrigin.fret ? "h" : "p"
  else if (n.slideOrigin) note.t = "s"
  else if (n.bendType === 2 || n.bendType === 4 || n.bendType === 7) {
    note.t = n.bendType === 4 ? "br" : "b"
    const quarterTones = n.maxBendPoint?.value ?? 4
    note.b = Math.max(1, Math.min(4, Math.round(quarterTones / 2)))
  }
  if (n.vibrato !== 0 || n.beat.vibrato !== 0) note.v = true
  if (n.isTieDestination) note.tie = true
  return note
}

/**
 * Converte compassos [from, to] da pista escolhida para o nosso modelo.
 * Só a primeira voz entra (é o que se toca numa guitarra).
 */
export function convertTrack(
  loaded: LoadedScore,
  trackIndex: number,
  from: number,
  to: number
): Pick<Song, "tuning" | "capo" | "bpm" | "ts" | "measures"> & { warnings: string[] } {
  const { score } = loaded
  const track = score.tracks[trackIndex]
  const staff = track.staves[0]
  const warnings: string[] = []
  const tuning = [...staff.stringTuning.tunings].reverse()
  const strings = tuning.length

  const first = score.masterBars[from]
  const ts: TimeSig = [first.timeSignatureNumerator, first.timeSignatureDenominator]
  let tempo = Math.round(score.tempo) || 90
  // andamento em vigor no primeiro compasso importado
  for (let i = 0; i <= from; i++) {
    const auto = score.masterBars[i].tempoAutomations[0]
    if (auto) tempo = Math.round(auto.value)
  }
  const bpm = Math.max(20, Math.min(400, tempo))

  let prevTs: TimeSig = ts
  let prevBpm = bpm
  let extraVoices = false
  const measures: Measure[] = []
  for (let i = from; i <= to; i++) {
    const mb = score.masterBars[i]
    const bar = staff.bars[i]
    if (!bar) break
    if (bar.voices.slice(1).some((v) => v.beats.some((b) => !b.isEmpty && !b.isRest))) extraVoices = true
    const beats: Beat[] = []
    for (const b of bar.voices[0]?.beats ?? []) {
      if (b.graceType !== 0) continue // notas de enfeite (grace) ficam de fora
      const beat: Beat = { d: durOf(b), n: [] }
      if (b.dots > 0) beat.dot = true
      const tup = tupletOf(b)
      if (tup) beat.tup = tup
      if (!b.isRest) {
        const notes = b.notes.map((n) => noteOf(n, strings)).filter((n): n is Note => n !== null)
        const seen = new Set<number>()
        beat.n = notes.filter((n) => (seen.has(n.s) ? false : (seen.add(n.s), true))).sort((a, c) => a.s - c.s)
      }
      if (b.isPalmMute || b.notes.some((n) => n.isPalmMute)) beat.pm = true
      if (b.isLetRing || b.notes.some((n) => n.isLetRing)) beat.lr = true
      if (b.pickStroke === 1) beat.st = "u"
      else if (b.pickStroke === 2) beat.st = "d"
      const chord = b.chordId ? staff.chords?.get(b.chordId) : undefined
      if (chord?.name) beat.ch = chord.name.slice(0, 60)
      const lyric = b.lyrics?.find((l) => l?.trim())
      if (lyric) beat.ly = lyric.slice(0, 60)
      if (b.text?.trim()) beat.tx = b.text.trim().slice(0, 60)
      beats.push(beat)
    }
    const measure: Measure = { beats: beats.length ? beats : [{ d: 1, n: [] }] }
    const sec = sectionName(mb.section)
    if (sec) measure.sec = sec
    const mts: TimeSig = [mb.timeSignatureNumerator, mb.timeSignatureDenominator]
    if (i > from && (mts[0] !== prevTs[0] || mts[1] !== prevTs[1])) measure.ts = mts
    prevTs = mts
    const auto = mb.tempoAutomations[0]
    if (i > from && auto && Math.round(auto.value) !== prevBpm) {
      measure.bpm = Math.max(20, Math.min(400, Math.round(auto.value)))
      prevBpm = measure.bpm
    }
    measures.push(measure)
  }
  if (!measures[0]?.sec) measures[0] = { ...measures[0], sec: from === 0 ? "Intro" : "Trecho" }
  if (extraVoices) warnings.push("A pista tinha uma segunda voz; só a primeira foi importada.")
  if (measures.some((m) => m.beats.some((b) => b.n.length > 6))) warnings.push("Alguns acordes foram cortados para 6 notas.")

  return { tuning, capo: Math.max(0, Math.min(12, staff.capo)), bpm, ts, measures, warnings }
}
