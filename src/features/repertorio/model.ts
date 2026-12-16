/**
 * Repertório: músicas (ou trechos) com tablatura própria e, opcionalmente, a
 * gravação para tocar junto.
 *
 * A tablatura é uma lista de compassos; cada compasso, uma lista de tempos
 * ("beats", no sentido do Guitar Pro: um momento com duração). Cada tempo tem
 * zero notas (pausa), uma nota (solo/riff) ou várias (acorde). Cordas vão de
 * 0 = 6ª (grave) a 5 = 1ª (aguda), como no resto do app.
 *
 * Os nomes dos campos são curtos porque uma música inteira tem milhares de
 * notas e o arquivo é gravado como JSON.
 */

/** Figura: 1 semibreve, 2 mínima, 4 semínima, 8 colcheia, 16 semicolcheia, 32 fusa. */
export type Dur = 1 | 2 | 4 | 8 | 16 | 32
export const DURS: readonly Dur[] = [1, 2, 4, 8, 16, 32]

/** Quiálteras aceitas: 3 no tempo de 2 (tercina), 5 e 6 no de 4, 7 no de 4. */
export type Tuplet = 3 | 5 | 6 | 7
export const TUPLETS: readonly Tuplet[] = [3, 5, 6, 7]
const TUPLET_SPACE: Record<Tuplet, number> = { 3: 2, 5: 4, 6: 4, 7: 4 }

/**
 * Técnica da nota (como chega nela):
 *  h hammer-on · p pull-off · s slide (do tempo anterior até esta) ·
 *  b bend · br bend e volta · x nota morta (abafada) · hn harmônico natural ·
 *  t tapping
 */
export type Tech = "h" | "p" | "s" | "b" | "br" | "x" | "hn" | "t"
export const TECHS: readonly Tech[] = ["h", "p", "s", "b", "br", "x", "hn", "t"]

export type Note = {
  /** corda: 0 = 6ª … 5 = 1ª */
  s: number
  /** casa */
  f: number
  t?: Tech
  /** bend em semitons (1 = meio tom, 2 = um tom) — só com t = b/br */
  b?: number
  /** vibrato */
  v?: true
  /** ligadura: continua a nota anterior, sem palhetar */
  tie?: true
}

export type Beat = {
  d: Dur
  dot?: true
  tup?: Tuplet
  /** notas; vazio = pausa */
  n: Note[]
  /** acorde escrito em cima (ex.: "Em", "F#5") */
  ch?: string
  /** id do acorde do catálogo (para mostrar o diagrama), quando houver */
  cid?: string
  /** sílaba/palavra da letra que cai neste tempo */
  ly?: string
  /** palm mute */
  pm?: true
  /** deixar soar */
  lr?: true
  /** palhetada: para baixo / para cima (também a direção da batida no acorde) */
  st?: "d" | "u"
  /** texto livre em cima (ex.: "Riff A", "x2") */
  tx?: string
}

/** Fórmula de compasso: [tempos, figura] — ex.: [4, 4], [6, 8]. */
export type TimeSig = [number, number]

export type Measure = {
  /** começa uma seção aqui (Intro, Verso, Refrão, Solo…) */
  sec?: string
  /** muda a fórmula de compasso a partir daqui */
  ts?: TimeSig
  /** muda o andamento (BPM de semínima) a partir daqui */
  bpm?: number
  beats: Beat[]
}

export const STEMS = ["guitar", "bass", "drums", "vocals", "piano", "other"] as const
export type StemId = (typeof STEMS)[number]

export const STEM_NAMES: Record<StemId, string> = {
  guitar: "Guitarra",
  bass: "Baixo",
  drums: "Bateria",
  vocals: "Voz",
  piano: "Teclado",
  other: "Outros",
}

export type AudioSource =
  | {
      kind: "file"
      /** nome original do arquivo (para mostrar) */
      name: string
      ext: string
      size: number
      /** duração em segundos */
      duration: number
      /** faixas separadas disponíveis (Demucs) */
      stems?: StemId[]
    }
  | { kind: "youtube"; videoId: string }

/**
 * De onde veio a tablatura, quando foi importada de um arquivo do Guitar Pro.
 * O arquivo fica guardado no servidor para trocar de pista ou de trecho depois
 * sem importar de novo. Compassos contados a partir de 1, como na tela.
 */
export type SongSource = {
  kind: "gp"
  /** nome original do arquivo (para mostrar) */
  name: string
  track: number
  trackName: string
  from: number
  to: number
}

/** Ponto de sincronia: o compasso `m` começa no segundo `t` da gravação. */
export type SyncPoint = { m: number; t: number }

export type Song = {
  id: string
  title: string
  artist?: string
  /** cordas soltas em MIDI, da 6ª para a 1ª */
  tuning: number[]
  capo: number
  /** andamento inicial (semínima) */
  bpm: number
  /** fórmula de compasso inicial */
  ts: TimeSig
  measures: Measure[]
  notes?: string
  audio?: AudioSource
  /** sincronia tab ↔ gravação; vazio = a tab segue só o BPM */
  sync?: SyncPoint[]
  source?: SongSource
  createdAt: string
  updatedAt: string
}

/** Resumo para a lista do repertório (sem os compassos). */
export type SongSummary = {
  id: string
  title: string
  artist?: string
  measures: number
  sections: string[]
  bpm: number
  audio?: "file" | "youtube"
  stems: boolean
  updatedAt: string
}

/**
 * Sincronia depois de trocar o trecho importado: os pontos acompanham o
 * compasso de origem (começar 4 compassos depois desloca tudo 4 para trás).
 */
export function remapSync(sync: SyncPoint[] | undefined, shift: number, measures: number): SyncPoint[] | undefined {
  if (!sync) return undefined
  const out = sync.map((p) => ({ m: p.m - shift, t: p.t })).filter((p) => p.m >= 0 && p.m <= measures)
  return out.length ? out : undefined
}

export const STANDARD_TUNING = [40, 45, 50, 55, 59, 64]

export const MAX_FRET = 24
export const MAX_MEASURES = 2000
export const MAX_BEATS_PER_MEASURE = 128

export function summarize(song: Song): SongSummary {
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    measures: song.measures.length,
    sections: song.measures.flatMap((m) => (m.sec ? [m.sec] : [])),
    bpm: song.bpm,
    audio: song.audio?.kind,
    stems: Boolean(song.audio?.kind === "file" && song.audio.stems?.length),
    updatedAt: song.updatedAt,
  }
}

// ---------------------------------------------------------------- durações

/** Duração do tempo em semínimas (1 = um tempo de 4/4). */
export function beatLength(beat: Pick<Beat, "d" | "dot" | "tup">): number {
  let q = 4 / beat.d
  if (beat.dot) q *= 1.5
  if (beat.tup) q *= TUPLET_SPACE[beat.tup] / beat.tup
  return q
}

/** Capacidade do compasso em semínimas: 4/4 → 4, 3/4 → 3, 6/8 → 3. */
export const measureCapacity = ([n, d]: TimeSig) => (n * 4) / d

/** Soma das durações dos tempos do compasso (em semínimas). */
export function measureFill(measure: Measure): number {
  return measure.beats.reduce((sum, b) => sum + beatLength(b), 0)
}

const EPS = 1e-6

export type MeasureState = "ok" | "short" | "long"

/** O compasso está completo, faltando ou sobrando tempo? */
export function measureState(measure: Measure, ts: TimeSig): MeasureState {
  const diff = measureFill(measure) - measureCapacity(ts)
  if (Math.abs(diff) < EPS) return "ok"
  return diff < 0 ? "short" : "long"
}

/**
 * Pausas que completam um tempo vazio de `q` semínimas, da maior figura para a
 * menor (ex.: 3 → mínima + semínima). Usado para preencher compassos novos.
 */
export function restsFor(q: number): Beat[] {
  const out: Beat[] = []
  let left = q
  for (const d of DURS) {
    const len = 4 / d
    while (left + EPS >= len) {
      out.push({ d, n: [] })
      left -= len
    }
    if (left < EPS) break
  }
  return out
}

export function emptyMeasure(ts: TimeSig): Measure {
  return { beats: restsFor(measureCapacity(ts)) }
}

// ---------------------------------------------------------------- linha do tempo

export type TimelineBeat = {
  /** índice do compasso e do tempo dentro dele */
  m: number
  i: number
  /** início em semínimas desde o começo da música */
  q: number
  len: number
}

export type TimelineMeasure = {
  index: number
  q: number
  len: number
  ts: TimeSig
  bpm: number
  /** segundos no andamento da tab (sem sincronia) */
  sec: number
  beats: TimelineBeat[]
  section?: string
}

export type Timeline = {
  measures: TimelineMeasure[]
  totalQ: number
  totalSec: number
}

/**
 * Onde cada compasso e cada tempo começa, em semínimas e em segundos no
 * andamento escrito. Compassos incompletos ocupam a capacidade da fórmula
 * (como num leitor de partitura); os que sobram ocupam o que têm.
 */
export function buildTimeline(song: Pick<Song, "measures" | "ts" | "bpm">): Timeline {
  let ts = song.ts
  let bpm = song.bpm
  let q = 0
  let sec = 0
  let section: string | undefined
  const measures: TimelineMeasure[] = song.measures.map((measure, index) => {
    if (measure.ts) ts = measure.ts
    if (measure.bpm) bpm = measure.bpm
    if (measure.sec) section = measure.sec
    const len = Math.max(measureCapacity(ts), measureFill(measure))
    let bq = q
    const beats = measure.beats.map((beat, i) => {
      const item = { m: index, i, q: bq, len: beatLength(beat) }
      bq += item.len
      return item
    })
    const out: TimelineMeasure = { index, q, len, ts, bpm, sec, beats, section }
    q += len
    sec += (len * 60) / bpm
    return out
  })
  return { measures, totalQ: q, totalSec: sec }
}

/** Compasso que contém a posição `q` (semínimas). */
export function measureAtQ(timeline: Timeline, q: number): number {
  const list = timeline.measures
  if (list.length === 0) return 0
  let lo = 0
  let hi = list.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (list[mid].q <= q + EPS) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** Segundos (andamento escrito) na posição `q`. */
export function tabSecondsAt(timeline: Timeline, q: number): number {
  const list = timeline.measures
  if (list.length === 0) return 0
  if (q >= timeline.totalQ) {
    const last = list[list.length - 1]
    return timeline.totalSec + ((q - timeline.totalQ) * 60) / last.bpm
  }
  if (q <= 0) return (q * 60) / list[0].bpm
  const m = list[measureAtQ(timeline, q)]
  return m.sec + ((q - m.q) * 60) / m.bpm
}

/** Posição `q` nos segundos `s` do andamento escrito (inverso de tabSecondsAt). */
export function qAtTabSeconds(timeline: Timeline, s: number): number {
  const list = timeline.measures
  if (list.length === 0) return 0
  if (s <= 0) return (s * list[0].bpm) / 60
  if (s >= timeline.totalSec) {
    const last = list[list.length - 1]
    return timeline.totalQ + ((s - timeline.totalSec) * last.bpm) / 60
  }
  let lo = 0
  let hi = list.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (list[mid].sec <= s) lo = mid
    else hi = mid - 1
  }
  const m = list[lo]
  return m.q + ((s - m.sec) * m.bpm) / 60
}

// ---------------------------------------------------------------- sincronia

/**
 * Relógio da música: converte posição na tab (semínimas) ↔ segundos da
 * gravação. Sem pontos de sincronia, os segundos são os do andamento escrito.
 * Com pontos, cada trecho entre dois pontos é esticado para caber (a banda
 * acelera e desacelera de verdade); antes do primeiro e depois do último, segue
 * o andamento do trecho vizinho.
 */
export type SongClock = {
  timeAt: (q: number) => number
  qAt: (t: number) => number
}

export function makeClock(timeline: Timeline, sync: SyncPoint[] = []): SongClock {
  const points = [...sync]
    .filter((p) => p.m >= 0 && p.m <= timeline.measures.length)
    .sort((a, b) => a.m - b.m)
    .filter((p, i, list) => i === 0 || (p.m > list[i - 1].m && p.t > list[i - 1].t))
    .map((p) => {
      const q = p.m < timeline.measures.length ? timeline.measures[p.m].q : timeline.totalQ
      return { s: tabSecondsAt(timeline, q), t: p.t }
    })

  if (points.length === 0)
    return { timeAt: (q) => tabSecondsAt(timeline, q), qAt: (t) => qAtTabSeconds(timeline, t) }

  // trechos lineares em "segundos da tab" → "segundos da gravação"
  const ratio = (i: number) => (points[i + 1].t - points[i].t) / (points[i + 1].s - points[i].s)
  const firstRatio = points.length > 1 ? ratio(0) : 1
  const lastRatio = points.length > 1 ? ratio(points.length - 2) : 1

  const sToT = (s: number) => {
    if (s <= points[0].s) return points[0].t + (s - points[0].s) * firstRatio
    const last = points[points.length - 1]
    if (s >= last.s) return last.t + (s - last.s) * lastRatio
    let i = 0
    while (points[i + 1].s < s) i++
    return points[i].t + (s - points[i].s) * ratio(i)
  }
  const tToS = (t: number) => {
    if (t <= points[0].t) return points[0].s + (t - points[0].t) / firstRatio
    const last = points[points.length - 1]
    if (t >= last.t) return last.s + (t - last.t) / lastRatio
    let i = 0
    while (points[i + 1].t < t) i++
    return points[i].s + (t - points[i].t) / ratio(i)
  }
  return {
    timeAt: (q) => sToT(tabSecondsAt(timeline, q)),
    qAt: (t) => qAtTabSeconds(timeline, tToS(t)),
  }
}

// ---------------------------------------------------------------- notas

const SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
const FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]

/** Nome da nota que soa (sem oitava), contando o capotraste. */
export function noteNameAt(tuning: number[], capo: number, note: Pick<Note, "s" | "f">, flats = false): string {
  const midi = tuning[note.s] + capo + note.f
  return (flats ? FLAT : SHARP)[((midi % 12) + 12) % 12]
}

/** MIDI da nota que soa. */
export const midiOf = (tuning: number[], capo: number, note: Pick<Note, "s" | "f">) => tuning[note.s] + capo + note.f

const NOTE_LETTERS = SHARP

/** Nome curto da afinação a partir das cordas (ex.: "E A D G B E", "Eb Ab Db Gb Bb Eb"). */
export function tuningLetters(tuning: number[]): string {
  const flats = tuning.some((m) => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12))
  return tuning.map((m) => (flats ? FLAT : NOTE_LETTERS)[((m % 12) + 12) % 12]).join(" ")
}

export function newId(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
  const rand = Math.random().toString(36).slice(2, 8)
  return `${slug || "musica"}-${rand}`
}

export function newSong(partial: Partial<Song> & { title: string }): Song {
  const now = new Date().toISOString()
  const ts: TimeSig = partial.ts ?? [4, 4]
  return {
    id: partial.id ?? newId(partial.title),
    title: partial.title,
    artist: partial.artist,
    tuning: partial.tuning ?? [...STANDARD_TUNING],
    capo: partial.capo ?? 0,
    bpm: partial.bpm ?? 90,
    ts,
    measures: partial.measures ?? [{ sec: "Intro", ...emptyMeasure(ts) }],
    notes: partial.notes,
    audio: partial.audio,
    sync: partial.sync,
    source: partial.source,
    createdAt: partial.createdAt ?? now,
    updatedAt: partial.updatedAt ?? now,
  }
}

/** Fórmula de compasso em vigor em cada compasso. */
export function timeSigs(song: Pick<Song, "measures" | "ts">): TimeSig[] {
  let ts = song.ts
  return song.measures.map((m) => (ts = m.ts ?? ts))
}

/** Seções da música: nome, compasso inicial e final (inclusive). */
export function sectionsOf(measures: Measure[]): { name: string; from: number; to: number }[] {
  const out: { name: string; from: number; to: number }[] = []
  measures.forEach((m, i) => {
    if (m.sec) {
      if (out.length) out[out.length - 1].to = i - 1
      out.push({ name: m.sec, from: i, to: measures.length - 1 })
    }
  })
  return out
}
