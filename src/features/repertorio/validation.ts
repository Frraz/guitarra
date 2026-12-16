/**
 * Validação das músicas do repertório (dados/repertorio/<id>.json).
 *
 * Sem imports de valor de propósito: roda no navegador e no servidor
 * (server/repertorio-api.ts), inclusive no container, onde só este arquivo é
 * copiado. As listas abaixo repetem as de model.ts (um teste confere).
 */
import type { AudioSource, Beat, Measure, Note, Song, SongSource, SyncPoint, TimeSig } from "./model.ts"

export const SONG_LIMITS = {
  title: 120,
  artist: 120,
  notes: 4000,
  measures: 2000,
  beatsPerMeasure: 128,
  notesPerBeat: 6,
  text: 60,
  section: 40,
  fret: 24,
  capo: 12,
  bpmMin: 20,
  bpmMax: 400,
  syncPoints: 2000,
} as const

export const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/

export const V_DURS = [1, 2, 4, 8, 16, 32] as const
export const V_TUPLETS = [3, 5, 6, 7] as const
export const V_TECHS = ["h", "p", "s", "b", "br", "x", "hn", "t"] as const
export const V_STEMS = ["guitar", "bass", "drums", "vocals", "piano", "other"] as const
const TS_DENOMS = [2, 4, 8, 16]
const AUDIO_EXTS = ["mp3", "m4a", "ogg", "opus", "wav", "flac", "webm"]
const YT_RE = /^[A-Za-z0-9_-]{11}$/

function fail(message: string): never {
  throw new Error(message)
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max

function text(v: unknown, max: number, field: string): string {
  if (typeof v !== "string") fail(`${field} deve ser texto.`)
  // sem caracteres de controle (quebra de linha só nas anotações)
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) fail(`${field} tem caracteres inválidos.`)
  if (v.length > max) fail(`${field} passa de ${max} caracteres.`)
  return v
}

function optText(v: unknown, max: number, field: string): string | undefined {
  if (v === undefined) return undefined
  const t = text(v, max, field).trim()
  return t ? t : undefined
}

function timeSig(v: unknown, field: string): TimeSig {
  if (!Array.isArray(v) || v.length !== 2 || !isInt(v[0], 1, 32) || !TS_DENOMS.includes(v[1] as number))
    fail(`${field}: fórmula de compasso inválida.`)
  return [v[0], v[1] as number]
}

function bpm(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < SONG_LIMITS.bpmMin || v > SONG_LIMITS.bpmMax)
    fail(`${field}: andamento deve ficar entre ${SONG_LIMITS.bpmMin} e ${SONG_LIMITS.bpmMax} BPM.`)
  return Math.round(v * 100) / 100
}

function note(v: unknown, where: string): Note {
  if (!isObject(v)) fail(`${where}: nota inválida.`)
  if (!isInt(v.s, 0, 5)) fail(`${where}: corda inválida.`)
  if (!isInt(v.f, 0, SONG_LIMITS.fret)) fail(`${where}: casa deve ficar entre 0 e ${SONG_LIMITS.fret}.`)
  const out: Note = { s: v.s, f: v.f }
  if (v.t !== undefined) {
    if (!V_TECHS.includes(v.t as never)) fail(`${where}: técnica desconhecida.`)
    out.t = v.t as Note["t"]
  }
  if (v.b !== undefined) {
    if (!isInt(v.b, 1, 4)) fail(`${where}: bend deve ser de 1 a 4 semitons.`)
    out.b = v.b
  }
  if (v.v === true) out.v = true
  if (v.tie === true) out.tie = true
  return out
}

function beat(v: unknown, where: string): Beat {
  if (!isObject(v)) fail(`${where}: tempo inválido.`)
  if (!V_DURS.includes(v.d as never)) fail(`${where}: figura inválida.`)
  if (!Array.isArray(v.n) || v.n.length > SONG_LIMITS.notesPerBeat) fail(`${where}: notas inválidas.`)
  const notes = v.n.map((n, i) => note(n, `${where}, nota ${i + 1}`))
  const strings = new Set(notes.map((n) => n.s))
  if (strings.size !== notes.length) fail(`${where}: duas notas na mesma corda.`)
  notes.sort((a, b) => a.s - b.s)
  const out: Beat = { d: v.d as Beat["d"], n: notes }
  if (v.dot === true) out.dot = true
  if (v.tup !== undefined) {
    if (!V_TUPLETS.includes(v.tup as never)) fail(`${where}: quiáltera inválida.`)
    out.tup = v.tup as Beat["tup"]
  }
  const ch = optText(v.ch, SONG_LIMITS.text, `${where}: acorde`)
  if (ch) out.ch = ch
  const cid = optText(v.cid, SONG_LIMITS.text, `${where}: id do acorde`)
  if (cid) out.cid = cid
  // a letra guarda espaços (sílabas "a-", "mor ")
  if (v.ly !== undefined) {
    const ly = text(v.ly, SONG_LIMITS.text, `${where}: letra`)
    if (ly.trim()) out.ly = ly
  }
  const tx = optText(v.tx, SONG_LIMITS.text, `${where}: texto`)
  if (tx) out.tx = tx
  if (v.pm === true) out.pm = true
  if (v.lr === true) out.lr = true
  if (v.st !== undefined) {
    if (v.st !== "d" && v.st !== "u") fail(`${where}: palhetada inválida.`)
    out.st = v.st
  }
  return out
}

function measure(v: unknown, index: number): Measure {
  const where = `Compasso ${index + 1}`
  if (!isObject(v)) fail(`${where}: inválido.`)
  if (!Array.isArray(v.beats) || v.beats.length === 0 || v.beats.length > SONG_LIMITS.beatsPerMeasure)
    fail(`${where}: precisa ter de 1 a ${SONG_LIMITS.beatsPerMeasure} tempos.`)
  const out: Measure = { beats: v.beats.map((b, i) => beat(b, `${where}, tempo ${i + 1}`)) }
  const sec = optText(v.sec, SONG_LIMITS.section, `${where}: seção`)
  if (sec) out.sec = sec
  if (v.ts !== undefined) out.ts = timeSig(v.ts, where)
  if (v.bpm !== undefined) out.bpm = bpm(v.bpm, where)
  return out
}

function audio(v: unknown): AudioSource | undefined {
  if (v === undefined) return undefined
  if (!isObject(v)) fail("Áudio inválido.")
  if (v.kind === "youtube") {
    if (typeof v.videoId !== "string" || !YT_RE.test(v.videoId)) fail("Vídeo do YouTube inválido.")
    return { kind: "youtube", videoId: v.videoId }
  }
  if (v.kind === "file") {
    if (typeof v.ext !== "string" || !AUDIO_EXTS.includes(v.ext)) fail("Formato de áudio não aceito.")
    if (typeof v.size !== "number" || v.size < 0) fail("Tamanho do áudio inválido.")
    if (typeof v.duration !== "number" || !Number.isFinite(v.duration) || v.duration < 0) fail("Duração do áudio inválida.")
    const out: AudioSource = {
      kind: "file",
      name: optText(v.name, 200, "Nome do áudio") ?? `musica.${v.ext}`,
      ext: v.ext,
      size: v.size,
      duration: v.duration,
    }
    if (v.stems !== undefined) {
      if (!Array.isArray(v.stems) || v.stems.some((s) => !V_STEMS.includes(s as never))) fail("Faixas inválidas.")
      if (v.stems.length) out.stems = [...new Set(v.stems as (typeof V_STEMS)[number][])]
    }
    return out
  }
  fail("Tipo de áudio desconhecido.")
}

function syncPoints(v: unknown, measures: number): SyncPoint[] | undefined {
  if (v === undefined) return undefined
  if (!Array.isArray(v) || v.length > SONG_LIMITS.syncPoints) fail("Sincronia inválida.")
  const points = v.map((p) => {
    if (!isObject(p) || !isInt(p.m, 0, measures) || typeof p.t !== "number" || !Number.isFinite(p.t) || p.t < 0)
      fail("Ponto de sincronia inválido.")
    return { m: p.m, t: Math.round(p.t * 1000) / 1000 }
  })
  points.sort((a, b) => a.m - b.m)
  return points.length ? points : undefined
}

function songSource(v: unknown): SongSource | undefined {
  if (v === undefined) return undefined
  if (!isObject(v) || v.kind !== "gp") fail("Origem da tablatura inválida.")
  if (!isInt(v.track, 0, 255)) fail("Pista inválida.")
  if (!isInt(v.from, 1, 100_000) || !isInt(v.to, v.from, 100_000)) fail("Trecho importado inválido.")
  return {
    kind: "gp",
    name: optText(v.name, 200, "Nome do arquivo") ?? "tablatura.gp",
    track: v.track,
    trackName: optText(v.trackName, SONG_LIMITS.text, "Nome da pista") ?? `Pista ${v.track + 1}`,
    from: v.from,
    to: v.to,
  }
}

function isoDate(v: unknown, field: string): string {
  if (typeof v !== "string" || Number.isNaN(Date.parse(v))) fail(`${field} inválida.`)
  return v
}

export function parseSong(raw: unknown): Song {
  if (!isObject(raw)) fail("Música inválida.")
  if (typeof raw.id !== "string" || !ID_RE.test(raw.id)) fail("Identificador da música inválido.")
  const title = text(raw.title, SONG_LIMITS.title, "Título").trim()
  if (!title) fail("Dê um nome para a música.")
  if (!Array.isArray(raw.tuning) || raw.tuning.length !== 6 || raw.tuning.some((m) => !isInt(m, 20, 80)))
    fail("Afinação inválida.")
  if (!isInt(raw.capo, 0, SONG_LIMITS.capo)) fail(`Capotraste deve ficar entre 0 e ${SONG_LIMITS.capo}.`)
  if (!Array.isArray(raw.measures) || raw.measures.length === 0 || raw.measures.length > SONG_LIMITS.measures)
    fail(`A música precisa ter de 1 a ${SONG_LIMITS.measures} compassos.`)
  const measures = raw.measures.map((m, i) => measure(m, i))
  const song: Song = {
    id: raw.id,
    title,
    tuning: raw.tuning as number[],
    capo: raw.capo,
    bpm: bpm(raw.bpm, "Música"),
    ts: timeSig(raw.ts, "Música"),
    measures,
    createdAt: isoDate(raw.createdAt, "Data de criação"),
    updatedAt: isoDate(raw.updatedAt, "Data de alteração"),
  }
  const artist = optText(raw.artist, SONG_LIMITS.artist, "Artista")
  if (artist) song.artist = artist
  if (raw.notes !== undefined) {
    const notes = text(raw.notes, SONG_LIMITS.notes, "Anotações").trim()
    if (notes) song.notes = notes
  }
  const a = audio(raw.audio)
  if (a) song.audio = a
  const sync = syncPoints(raw.sync, measures.length)
  if (sync) song.sync = sync
  const source = songSource(raw.source)
  if (source) song.source = source
  return song
}
