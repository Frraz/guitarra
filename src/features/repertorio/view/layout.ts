/**
 * Diagramação da tablatura: largura de cada tempo e de cada compasso, quebra
 * em linhas e posição horizontal de cada tempo. Função pura (testada); o
 * desenho fica em TabSheet.tsx.
 *
 * A largura de um tempo cresce com a duração (como no Songsterr e no Guitar
 * Pro), mas também abre espaço para o que está escrito nele: casa de dois
 * dígitos, nome do acorde, sílaba da letra.
 */
import { beatLength, type Beat, type Song, type TimeSig } from "../model"
import { timeSigs } from "../model"

export const METRICS = {
  stringGap: 13,
  /** espaço à esquerda de cada compasso (barra + respiro) */
  measurePad: 14,
  /** espaço extra no primeiro compasso da linha (TAB + afinação) */
  rowLead: 34,
  /** compasso que muda a fórmula: desenha "4/4" */
  tsWidth: 24,
  charWidth: 6.6,
  minBeat: 20,
} as const

/** Largura natural do tempo, em px na escala 1. */
export function beatWidth(beat: Beat): number {
  const q = beatLength(beat)
  // ~ logarítmica na duração: semicolcheia 22, colcheia 26, semínima 34, mínima 46, semibreve 60
  const byDur = METRICS.minBeat + Math.max(0, Math.log2(q * 4) * 6.4) + (q >= 1 ? q * 1.5 : 0)
  const fret = Math.max(0, ...beat.n.map((n) => (String(n.f).length + (n.t === "hn" ? 2 : 0) + (n.tie ? 2 : 0)) * 7 + 8))
  const text = Math.max(
    beat.ch ? beat.ch.length * METRICS.charWidth * 1.25 + 8 : 0,
    beat.ly ? beat.ly.length * METRICS.charWidth + 4 : 0,
    beat.tx ? beat.tx.length * METRICS.charWidth * 0.9 + 4 : 0
  )
  return Math.max(byDur, fret, text)
}

export type LaidBeat = { x: number; w: number }

export type LaidMeasure = {
  index: number
  x: number
  width: number
  /** início da área dos tempos (depois da barra/fórmula) */
  contentX: number
  beats: LaidBeat[]
  showTs: TimeSig | null
}

export type Row = {
  measures: LaidMeasure[]
  width: number
}

/**
 * Quebra os compassos em linhas de `width` px e estica cada linha para
 * preencher a largura (menos a última, que fica natural se estiver curta).
 * `scale` acompanha o tamanho da fonte da raiz (telas grandes).
 */
export function layoutRows(song: Pick<Song, "measures" | "ts">, width: number, scale = 1, maxPerRow = 8): Row[] {
  const sigs = timeSigs(song)
  const natural = song.measures.map((m, index) => {
    const showTs = index === 0 || m.ts ? sigs[index] : null
    const beats = m.beats.map(beatWidth)
    const content = beats.reduce((a, b) => a + b, 0)
    return { index, beats, content, showTs, base: METRICS.measurePad + (showTs ? METRICS.tsWidth : 0) }
  })

  const avail = Math.max(200, width / scale)
  const rows: { items: typeof natural; lead: number }[] = []
  let current: typeof natural = []
  let used = METRICS.rowLead
  for (const item of natural) {
    const w = item.base + item.content
    if (current.length && (used + w > avail || current.length >= maxPerRow)) {
      rows.push({ items: current, lead: METRICS.rowLead })
      current = []
      used = METRICS.rowLead
    }
    current.push(item)
    used += w
  }
  if (current.length) rows.push({ items: current, lead: METRICS.rowLead })

  return rows.map((row, r) => {
    const naturalWidth = row.lead + row.items.reduce((a, m) => a + m.base + m.content, 0)
    const last = r === rows.length - 1
    // só estica o conteúdo (tempos), não as margens fixas
    const fixed = row.lead + row.items.reduce((a, m) => a + m.base, 0)
    const contentTotal = naturalWidth - fixed
    const stretch = last && naturalWidth < avail * 0.75 ? 1 : Math.max(1, (avail - fixed) / Math.max(1, contentTotal))
    let x = row.lead
    const measures: LaidMeasure[] = row.items.map((m) => {
      const contentX = x + m.base
      let bx = contentX
      const beats = m.beats.map((w) => {
        const laid = { x: bx * scale, w: w * stretch * scale }
        bx += w * stretch
        return laid
      })
      const out: LaidMeasure = {
        index: m.index,
        x: x * scale,
        width: (bx - x) * scale,
        contentX: contentX * scale,
        beats,
        showTs: m.showTs,
      }
      x = bx
      return out
    })
    return { measures, width: x * scale }
  })
}

/** Onde está o compasso: linha e posição na linha. */
export function locateMeasure(rows: Row[], index: number): { row: number; measure: LaidMeasure } | null {
  for (let r = 0; r < rows.length; r++) {
    const m = rows[r].measures.find((mm) => mm.index === index)
    if (m) return { row: r, measure: m }
  }
  return null
}
