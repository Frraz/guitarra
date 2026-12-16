/**
 * A folha da tablatura, em SVG próprio: pauta de 6 cordas no "papel de
 * cifra", ritmo embaixo (hastes, colchetes, pausas, pontos, quiálteras),
 * acordes e seções em cima, letra no pé, técnicas desenhadas (ligados, slide,
 * bend, vibrato, palm mute, palhetada).
 *
 * O cursor de reprodução é um elemento absoluto movido por
 * requestAnimationFrame (sem re-render do React); as notas que soam acendem
 * trocando uma classe no grupo do tempo.
 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"

import { cn } from "@/lib/utils"

import {
  beatLength,
  buildTimeline,
  measureAtQ,
  measureState,
  noteNameAt,
  timeSigs,
  type Beat,
  type Note,
  type Song,
  type Timeline,
} from "../model"
import { layoutRows, METRICS, type LaidMeasure, type Row } from "./layout"
import type { TabLabels } from "../prefs"

export type Selection = { m: number; i: number; s: number }

type Lanes = {
  top: number
  chord: number
  staff: number
  rhythm: number
  pick: number
  /** linha do "P.M." (acima da pauta, longe das setas de palhetada) */
  pm: number
  lyric: number
  height: number
  gap: number
}

function lanesFor(song: Song, scale: number): Lanes {
  const gap = METRICS.stringGap * scale
  const hasChords = song.measures.some((m) => m.beats.some((b) => b.ch))
  const hasLyrics = song.measures.some((m) => m.beats.some((b) => b.ly))
  const hasPm = song.measures.some((m) => m.beats.some((b) => b.pm))
  const top = 4 * scale
  const chord = top + 20 * scale
  const staff = chord + ((hasChords ? 22 : 8) + (hasPm ? 18 : 0)) * scale
  const pm = staff - 22 * scale
  const rhythm = staff + gap * 5 + 10 * scale
  const pick = rhythm + 30 * scale
  const lyric = pick + 18 * scale
  const height = (hasLyrics ? lyric + 20 * scale : pick + 10 * scale) + 4 * scale
  return { top, chord, staff, rhythm, pick, pm, lyric, height, gap }
}

const noteX = (b: { x: number; w: number }, scale: number) => b.x + Math.min(b.w / 2, 11 * scale)

const BEND_LABEL: Record<number, string> = { 1: "½", 2: "1", 3: "1½", 4: "2" }

function fretLabel(note: Note, song: Song, labels: TabLabels) {
  if (note.t === "x") return "x"
  const core = labels === "nota" ? noteNameAt(song.tuning, song.capo, note) : String(note.f)
  if (note.t === "hn") return `<${core}>`
  if (note.tie) return `(${core})`
  return core
}

/** Níveis de colchete: colcheia 1, semicolcheia 2, fusa 3. */
const flagsOf = (d: number) => (d >= 8 ? Math.log2(d) - 2 : 0)

type RowProps = {
  row: Row
  song: Song
  lanes: Lanes
  scale: number
  labels: TabLabels
  loop: { from: number; to: number } | null
  width: number
  isFirst: boolean
  showStates: boolean
}

const RowSvg = memo(function RowSvg({ row, song, lanes, scale, labels, loop, width, isFirst, showStates }: RowProps) {
  const { gap } = lanes
  const y = (s: number) => lanes.staff + (5 - s) * gap
  const sigs = useMemo(() => timeSigs(song), [song])
  const fs = (n: number) => n * scale
  const tuningLetters = song.tuning.map((m) => ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"][m % 12])

  return (
    <svg
      width={width}
      height={lanes.height}
      viewBox={`0 0 ${width} ${lanes.height}`}
      className="tab-row block select-none"
      aria-hidden
    >
      {/* loop */}
      {loop &&
        row.measures
          .filter((m) => m.index >= loop.from && m.index <= loop.to)
          .map((m) => (
            <rect
              key={`loop-${m.index}`}
              x={m.x}
              y={lanes.staff - 6 * scale}
              width={m.width}
              height={gap * 5 + 12 * scale}
              className="fill-primary/18"
            />
          ))}

      {/* cordas */}
      {Array.from({ length: 6 }, (_, s) => (
        <line key={s} x1={0} x2={row.width} y1={y(s)} y2={y(s)} className="stroke-ink/35" strokeWidth={1} />
      ))}

      {/* TAB + afinação no começo da linha */}
      {isFirst ? (
        <text
          x={4 * scale}
          y={lanes.staff + gap * 2.5}
          className="fill-ink font-display font-extrabold"
          fontSize={fs(13)}
          dominantBaseline="middle"
          letterSpacing={1}
        >
          TAB
        </text>
      ) : (
        tuningLetters.map((l, s) => (
          <text
            key={s}
            x={12 * scale}
            y={y(s)}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-ink/45 font-semibold"
            fontSize={fs(8.5)}
          >
            {l}
          </text>
        ))
      )}
      <line x1={row.width} x2={row.width} y1={y(5)} y2={y(0)} className="stroke-ink/70" strokeWidth={1.5} />

      {row.measures.map((lm) => (
        <MeasureSvg
          key={lm.index}
          lm={lm}
          song={song}
          lanes={lanes}
          scale={scale}
          labels={labels}
          ts={sigs[lm.index]}
          showState={showStates}
        />
      ))}
    </svg>
  )
})

function MeasureSvg({
  lm,
  song,
  lanes,
  scale,
  labels,
  ts,
  showState,
}: {
  lm: LaidMeasure
  song: Song
  lanes: Lanes
  scale: number
  labels: TabLabels
  ts: [number, number]
  showState: boolean
}) {
  const measure = song.measures[lm.index]
  const { gap } = lanes
  const y = (s: number) => lanes.staff + (5 - s) * gap
  const fs = (n: number) => n * scale
  const prevMeasure = lm.index > 0 ? song.measures[lm.index - 1] : null
  const state = showState ? measureState(measure, ts) : "ok"

  // posição de cada tempo dentro do compasso (semínimas), para agrupar colchetes
  let acc = 0
  const qs = measure.beats.map((b) => {
    const q = acc
    acc += beatLength(b)
    return q
  })

  const xs = lm.beats.map((b) => noteX(b, scale))

  // grupos de colchete: tempos seguidos com colcheia ou menor, na mesma semínima, sem pausa
  const groups: number[][] = []
  measure.beats.forEach((b, i) => {
    const beamable = b.d >= 8 && b.n.length > 0
    const last = groups[groups.length - 1]
    const prevIdx = last?.[last.length - 1]
    const sameBeat =
      prevIdx !== undefined &&
      prevIdx === i - 1 &&
      Math.floor(qs[i] + 1e-6) === Math.floor(qs[prevIdx] + 1e-6) &&
      // tercinas ficam juntas mesmo atravessando o tempo
      (measure.beats[prevIdx].tup ?? 0) === (b.tup ?? 0)
    if (beamable && sameBeat) last.push(i)
    else if (beamable) groups.push([i])
  })

  const stemBottom = lanes.rhythm + 20 * scale
  const beamGap = 3.6 * scale

  return (
    <g data-m={lm.index}>
      {/* barra de compasso */}
      <line x1={lm.x} x2={lm.x} y1={y(5)} y2={y(0)} className="stroke-ink/70" strokeWidth={lm.index === 0 ? 0 : 1.2} />
      <text x={lm.x + 3 * scale} y={lanes.staff - 5 * scale} className="fill-ink/45 tabular-nums" fontSize={fs(8.5)}>
        {lm.index + 1}
      </text>
      {state !== "ok" && (
        <rect
          x={lm.x + 1}
          y={y(5) - 1}
          width={lm.width - 2}
          height={gap * 5 + 2}
          rx={3}
          className={cn("fill-transparent stroke-[1.5] [stroke-dasharray:4_3]", state === "short" ? "stroke-ink/40" : "stroke-off-tune")}
        />
      )}

      {/* seção */}
      {measure.sec && (
        <g>
          <rect
            x={lm.x}
            y={lanes.top}
            width={measure.sec.length * fs(7.4) + fs(14)}
            height={fs(17)}
            rx={fs(4)}
            className="fill-brass"
          />
          <text
            x={lm.x + fs(7)}
            y={lanes.top + fs(8.8)}
            dominantBaseline="central"
            className="fill-ink font-display font-extrabold uppercase"
            fontSize={fs(12)}
            letterSpacing={0.6}
          >
            {measure.sec}
          </text>
        </g>
      )}

      {/* mudança de andamento */}
      {measure.bpm && (
        <text
          x={lm.x + (measure.sec ? measure.sec.length * fs(7.4) + fs(20) : fs(4))}
          y={lanes.top + fs(9)}
          dominantBaseline="central"
          className="fill-ink/70 font-semibold tabular-nums"
          fontSize={fs(10)}
        >
          ♩ = {measure.bpm}
        </text>
      )}

      {/* fórmula de compasso */}
      {lm.showTs && (
        <g className="fill-ink font-display font-extrabold" fontSize={fs(17)}>
          <text x={lm.contentX - fs(13)} y={lanes.staff + gap * 1.35} textAnchor="middle" dominantBaseline="central">
            {lm.showTs[0]}
          </text>
          <text x={lm.contentX - fs(13)} y={lanes.staff + gap * 3.65} textAnchor="middle" dominantBaseline="central">
            {lm.showTs[1]}
          </text>
        </g>
      )}

      {/* palm mute: "P.M." e a linha tracejada enquanto durar */}
      {measure.beats.map((b, i) => {
        if (!b.pm) return null
        const prevPm = i > 0 ? measure.beats[i - 1].pm : prevMeasure?.beats[prevMeasure.beats.length - 1]?.pm
        const nextPm = measure.beats[i + 1]?.pm
        const x0 = xs[i]
        const x1 = nextPm ? xs[i + 1] : x0 + Math.max(fs(18), lm.beats[i].w * 0.7)
        return (
          <g key={`pm-${i}`} className="fill-ink/70 stroke-ink/50">
            {!prevPm && (
              <text x={x0 - fs(4)} y={lanes.pm} fontSize={fs(9)} className="stroke-0 font-semibold" dominantBaseline="central">
                P.M.
              </text>
            )}
            <line
              x1={prevPm ? x0 - fs(2) : x0 + fs(20)}
              x2={x1}
              y1={lanes.pm}
              y2={lanes.pm}
              strokeDasharray={`${fs(3)} ${fs(2.5)}`}
              strokeWidth={1}
            />
          </g>
        )
      })}

      {measure.beats.map((beat, i) => (
        <BeatSvg
          key={i}
          m={lm.index}
          i={i}
          beat={beat}
          prev={i > 0 ? measure.beats[i - 1] : (prevMeasure?.beats[prevMeasure.beats.length - 1] ?? null)}
          prevX={i > 0 ? xs[i - 1] : null}
          x={xs[i]}
          lb={lm.beats[i]}
          song={song}
          lanes={lanes}
          scale={scale}
          labels={labels}
          inGroup={groups.some((g) => g.length > 1 && g.includes(i))}
        />
      ))}

      {/* colchetes ligados */}
      {groups
        .filter((g) => g.length > 1)
        .map((g, gi) => {
          const maxLevel = Math.max(...g.map((i) => flagsOf(measure.beats[i].d)))
          const lines = []
          for (let level = 1; level <= maxLevel; level++) {
            const yy = stemBottom - (level - 1) * beamGap
            let k = 0
            while (k < g.length) {
              if (flagsOf(measure.beats[g[k]].d) < level) {
                k++
                continue
              }
              let e = k
              while (e + 1 < g.length && flagsOf(measure.beats[g[e + 1]].d) >= level) e++
              const x0 = xs[g[k]]
              let x1 = xs[g[e]]
              // nota sozinha nesse nível: meio-colchete virado para a vizinha
              if (e === k) x1 = k === g.length - 1 ? x0 - fs(6) : x0 + fs(6)
              lines.push(<line key={`${level}-${k}`} x1={x0} x2={x1} y1={yy} y2={yy} strokeWidth={fs(2.6)} className="stroke-ink" />)
              k = e + 1
            }
          }
          const tup = measure.beats[g[0]].tup
          return (
            <g key={`beam-${gi}`}>
              {lines}
              {tup && (
                <text
                  x={(xs[g[0]] + xs[g[g.length - 1]]) / 2}
                  y={stemBottom + fs(9)}
                  textAnchor="middle"
                  className="fill-ink font-semibold italic"
                  fontSize={fs(9)}
                >
                  {tup}
                </text>
              )}
            </g>
          )
        })}
    </g>
  )
}

function BeatSvg({
  m,
  i,
  beat,
  prev,
  prevX,
  x,
  lb,
  song,
  lanes,
  scale,
  labels,
  inGroup,
}: {
  m: number
  i: number
  beat: Beat
  prev: Beat | null
  prevX: number | null
  x: number
  lb: { x: number; w: number }
  song: Song
  lanes: Lanes
  scale: number
  labels: TabLabels
  inGroup: boolean
}) {
  const { gap } = lanes
  const y = (s: number) => lanes.staff + (5 - s) * gap
  const fs = (n: number) => n * scale
  const stemTop = lanes.rhythm
  const stemBottom = lanes.rhythm + 20 * scale
  const rest = beat.n.length === 0
  const flags = flagsOf(beat.d)

  return (
    <g className="tab-beat" data-b={`${m}-${i}`}>
      {/* área de clique: a coluna inteira do tempo */}
      <rect x={lb.x} y={lanes.chord - fs(4)} width={lb.w} height={lanes.height - lanes.chord} className="tab-hit fill-transparent" />

      {beat.ch && (
        <text
          x={x - fs(3)}
          y={lanes.chord + fs(8)}
          dominantBaseline="central"
          className="tab-chord fill-ink font-display font-extrabold"
          fontSize={fs(15)}
          data-cid={beat.cid ?? ""}
          data-ch={beat.ch}
        >
          {beat.ch.replace("#", "♯").replace(/(?<=[A-G])b/, "♭")}
        </text>
      )}
      {beat.tx && (
        <text x={x - fs(3)} y={lanes.chord - fs(5)} className="fill-ink/65 italic" fontSize={fs(10)}>
          {beat.tx}
        </text>
      )}

      {beat.n.map((n) => {
        const label = fretLabel(n, song, labels)
        const w = label.length * fs(7) + fs(3)
        const prevNote = prev?.n.find((p) => p.s === n.s)
        return (
          <g key={n.s}>
            {/* ligado (h/p) e slide a partir da nota anterior na mesma corda */}
            {prevNote && prevX !== null && (n.t === "h" || n.t === "p") && (
              <g className="stroke-ink/60 fill-none">
                <path
                  d={`M ${prevX + fs(4)} ${y(n.s) - fs(6)} Q ${(prevX + x) / 2} ${y(n.s) - fs(13)} ${x - fs(4)} ${y(n.s) - fs(6)}`}
                  strokeWidth={1.1}
                />
                <text
                  x={(prevX + x) / 2}
                  y={y(n.s) - fs(13)}
                  textAnchor="middle"
                  className="fill-ink/80 stroke-0 font-semibold"
                  fontSize={fs(8.5)}
                >
                  {n.t}
                </text>
              </g>
            )}
            {prevNote && prevX !== null && n.t === "s" && (
              <line
                x1={prevX + fs(7)}
                x2={x - fs(7)}
                y1={y(n.s) + (n.f > prevNote.f ? fs(3) : -fs(3))}
                y2={y(n.s) + (n.f > prevNote.f ? -fs(3) : fs(3))}
                className="stroke-ink/70"
                strokeWidth={1.2}
              />
            )}
            <rect
              x={x - w / 2}
              y={y(n.s) - fs(6.5)}
              width={w}
              height={fs(13)}
              rx={fs(3)}
              className="tab-knock fill-paper"
            />
            <text
              x={x}
              y={y(n.s)}
              textAnchor="middle"
              dominantBaseline="central"
              className={cn("tab-fret fill-ink font-bold tabular-nums", n.tie && "fill-ink/55")}
              fontSize={fs(labels === "nota" ? 10.5 : 11.5)}
            >
              {label}
            </text>
            {(n.t === "b" || n.t === "br") && n.b && (
              <g className="stroke-ink fill-ink">
                <path
                  d={`M ${x + w / 2} ${y(n.s)} Q ${x + w / 2 + fs(9)} ${y(n.s)} ${x + w / 2 + fs(9)} ${y(n.s) - fs(15)}`}
                  fill="none"
                  strokeWidth={1.2}
                />
                <path
                  d={`M ${x + w / 2 + fs(6)} ${y(n.s) - fs(12)} L ${x + w / 2 + fs(9)} ${y(n.s) - fs(17)} L ${x + w / 2 + fs(12)} ${y(n.s) - fs(12)} Z`}
                  strokeWidth={0}
                />
                <text x={x + w / 2 + fs(9)} y={y(n.s) - fs(20)} textAnchor="middle" className="stroke-0 font-bold" fontSize={fs(9)}>
                  {BEND_LABEL[n.b]}
                  {n.t === "br" ? "↓" : ""}
                </text>
              </g>
            )}
            {n.v && (
              <path
                d={`M ${x - fs(6)} ${y(n.s) - fs(9)} q ${fs(2)} ${-fs(3)} ${fs(4)} 0 t ${fs(4)} 0 t ${fs(4)} 0`}
                className="fill-none stroke-ink/80"
                strokeWidth={1.1}
              />
            )}
            {n.t === "t" && (
              <text x={x} y={y(n.s) - fs(9)} textAnchor="middle" className="fill-ink font-bold" fontSize={fs(8.5)}>
                T
              </text>
            )}
          </g>
        )
      })}

      {/* ritmo */}
      {rest ? (
        <RestGlyph d={beat.d} x={x} y={stemTop + fs(10)} s={scale} />
      ) : beat.d === 1 ? null : (
        <g className="stroke-ink">
          <line x1={x} x2={x} y1={beat.d === 2 ? stemTop + fs(10) : stemTop} y2={stemBottom} strokeWidth={1.2} />
          {!inGroup &&
            Array.from({ length: flags }, (_, k) => (
              <path
                key={k}
                d={`M ${x} ${stemBottom - k * fs(4)} q ${fs(5)} ${-fs(2)} ${fs(6)} ${-fs(8)}`}
                className="fill-none"
                strokeWidth={1.4}
              />
            ))}
        </g>
      )}
      {beat.dot && <circle cx={x + fs(4)} cy={stemBottom - fs(2)} r={fs(1.6)} className="fill-ink" />}
      {beat.tup && !inGroup && (
        <text x={x} y={stemBottom + fs(9)} textAnchor="middle" className="fill-ink font-semibold italic" fontSize={fs(9)}>
          {beat.tup}
        </text>
      )}

      {/* palhetada */}
      {beat.st && (
        <path
          d={
            beat.st === "d"
              ? `M ${x - fs(4)} ${lanes.pick + fs(1)} h ${fs(8)} v ${fs(3)} M ${x - fs(4)} ${lanes.pick + fs(1)} v ${fs(7)} M ${x + fs(4)} ${lanes.pick + fs(1)} v ${fs(7)}`
              : `M ${x - fs(4)} ${lanes.pick + fs(1)} L ${x} ${lanes.pick + fs(9)} L ${x + fs(4)} ${lanes.pick + fs(1)}`
          }
          className="fill-none stroke-ink/75"
          strokeWidth={1.3}
          aria-label={beat.st === "d" ? "palhetada para baixo" : "palhetada para cima"}
        />
      )}

      {beat.ly && (
        <text x={x - fs(3)} y={lanes.lyric + fs(8)} dominantBaseline="central" className="fill-ink/90" fontSize={fs(12)}>
          {beat.ly}
        </text>
      )}
    </g>
  )
}

/** Pausas desenhadas (sem fontes musicais): blocos para semibreve/mínima, raio para semínima, gancho para as menores. */
function RestGlyph({ d, x, y, s }: { d: number; x: number; y: number; s: number }) {
  const f = (n: number) => n * s
  if (d === 1) return <rect x={x - f(4)} y={y - f(2)} width={f(8)} height={f(3)} className="fill-ink/70" />
  if (d === 2) return <rect x={x - f(4)} y={y + f(1)} width={f(8)} height={f(3)} className="fill-ink/70" />
  if (d === 4)
    return (
      <path
        d={`M ${x - f(1)} ${y - f(6)} l ${f(3)} ${f(4)} l ${-f(3)} ${f(3)} l ${f(3)} ${f(4)} q ${-f(4)} ${-f(1)} ${-f(2)} ${f(3)}`}
        className="fill-none stroke-ink/70"
        strokeWidth={f(1.5)}
      />
    )
  const hooks = Math.log2(d) - 2
  return (
    <g className="fill-ink/70 stroke-ink/70">
      {Array.from({ length: hooks }, (_, k) => (
        <circle key={k} cx={x - f(2) - k * f(1)} cy={y - f(4) + k * f(4)} r={f(1.6)} />
      ))}
      <line x1={x + f(2)} y1={y - f(5)} x2={x - f(1) - hooks * f(1)} y2={y + f(5)} strokeWidth={f(1.2)} />
    </g>
  )
}

// ------------------------------------------------------------------ folha

export type TabSheetProps = {
  song: Song
  labels: TabLabels
  loop?: { from: number; to: number } | null
  /** posição de reprodução (semínimas), lida a cada quadro; ausente = sem cursor */
  getPositionQ?: () => number
  playing?: boolean
  /** cursor do editor */
  selection?: Selection | null
  /** compassos selecionados no editor (para copiar/colar/apagar) */
  range?: { from: number; to: number } | null
  /** modo palco: só a linha atual e a próxima, maiores */
  stage?: boolean
  showStates?: boolean
  onBeatPointer?: (pos: Selection, event: ReactPointerEvent) => void
  onMeasureChange?: (m: number) => void
  onChordHover?: (info: { cid: string; ch: string; rect: DOMRect } | null) => void
  className?: string
}

export function TabSheet({
  song,
  labels,
  loop = null,
  getPositionQ,
  playing = false,
  selection = null,
  range = null,
  stage = false,
  showStates = false,
  onBeatPointer,
  onMeasureChange,
  onChordHover,
  className,
}: TabSheetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const rowRefs = useRef<(HTMLDivElement | null)[]>([])
  const [width, setWidth] = useState(0)
  const [rootScale, setRootScale] = useState(1)
  const [stageRow, setStageRow] = useState(0)

  useLayoutEffect(() => {
    const el = containerRef.current
    if (!el) return
    const measure = () => {
      setWidth(el.clientWidth)
      setRootScale(parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const scale = rootScale * (stage ? 1.55 : 1.12)
  const rows = useMemo(() => (width > 0 ? layoutRows(song, width - 2, scale) : []), [song, width, scale])
  const lanes = useMemo(() => lanesFor(song, scale), [song, scale])
  const timeline: Timeline = useMemo(() => buildTimeline(song), [song])

  // onde cada compasso está desenhado
  const where = useMemo(() => {
    const map = new Map<number, { row: number; lm: LaidMeasure }>()
    rows.forEach((r, ri) => r.measures.forEach((lm) => map.set(lm.index, { row: ri, lm })))
    return map
  }, [rows])

  const visibleRows = stage ? rows.slice(stageRow, stageRow + 2) : rows
  const rowOffset = stage ? stageRow : 0

  // cursor de reprodução + notas acesas
  const lastBeat = useRef<string>("")
  const lastMeasure = useRef(-1)
  const lastRow = useRef(-1)
  useEffect(() => {
    if (!getPositionQ) return
    let raf = 0
    const container = containerRef.current
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const cursor = cursorRef.current
      if (!cursor || !container) return
      const q = getPositionQ()
      const m = measureAtQ(timeline, q)
      const tm = timeline.measures[m]
      const loc = where.get(m)
      if (!tm || !loc) {
        cursor.style.opacity = "0"
        return
      }
      if (m !== lastMeasure.current) {
        lastMeasure.current = m
        onMeasureChange?.(m)
      }
      if (stage && (loc.row < stageRow || loc.row > stageRow + 1 || (loc.row === stageRow + 1 && playing))) {
        setStageRow(loc.row)
      }
      // x: entre o tempo atual e o próximo, proporcional ao tempo
      let bi = 0
      while (bi + 1 < tm.beats.length && tm.beats[bi + 1].q <= q + 1e-6) bi++
      const b = tm.beats[bi]
      const x0 = b ? noteX(loc.lm.beats[bi], scale) : loc.lm.contentX
      const nextX = bi + 1 < tm.beats.length ? noteX(loc.lm.beats[bi + 1], scale) : loc.lm.x + loc.lm.width
      const q0 = b ? b.q : tm.q
      const q1 = bi + 1 < tm.beats.length ? tm.beats[bi + 1].q : tm.q + tm.len
      const frac = q1 > q0 ? Math.min(1, Math.max(0, (q - q0) / (q1 - q0))) : 0
      const x = x0 + (nextX - x0) * frac
      const rowEl = rowRefs.current[loc.row - rowOffset]
      if (!rowEl) return
      cursor.style.opacity = "1"
      cursor.style.transform = `translate3d(${rowEl.offsetLeft + x - 1.5}px, ${rowEl.offsetTop + lanes.staff - 8 * scale}px, 0)`
      cursor.style.height = `${lanes.gap * 5 + 16 * scale}px`

      // acende as notas do tempo atual
      const key = b ? `${m}-${bi}` : ""
      if (key !== lastBeat.current) {
        container.querySelector(".tab-beat.is-on")?.classList.remove("is-on")
        if (key && playing && q >= q0) container.querySelector(`[data-b="${key}"]`)?.classList.add("is-on")
        lastBeat.current = key
      }
      // página: mantém a linha atual à vista, um pouco acima do meio
      if (!stage && playing && loc.row !== lastRow.current) {
        lastRow.current = loc.row
        const rect = rowEl.getBoundingClientRect()
        const target = window.innerHeight * 0.28
        if (rect.top < 80 || rect.bottom > window.innerHeight - 160) {
          window.scrollBy({ top: rect.top - target, behavior: "smooth" })
        }
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      container?.querySelector(".tab-beat.is-on")?.classList.remove("is-on")
      lastBeat.current = ""
      lastRow.current = -1
    }
  }, [getPositionQ, timeline, where, scale, lanes, playing, stage, stageRow, rowOffset, onMeasureChange])

  // seleção do editor: rolar até ela
  const selLoc = selection ? where.get(selection.m) : undefined
  useEffect(() => {
    if (!selection || !selLoc) return
    const rowEl = rowRefs.current[selLoc.row - rowOffset]
    if (!rowEl) return
    const rect = rowEl.getBoundingClientRect()
    if (rect.top < 90 || rect.bottom > window.innerHeight - 140) rowEl.scrollIntoView({ block: "center", behavior: "smooth" })
  }, [selection, selLoc, rowOffset])

  // no palco, a seleção do editor puxa as duas linhas visíveis
  if (stage && selLoc && (selLoc.row < stageRow || selLoc.row > stageRow + 1)) setStageRow(selLoc.row)

  const pointer = (event: ReactPointerEvent<HTMLDivElement>, rowIndex: number) => {
    const target = event.target as Element
    const chord = target.closest(".tab-chord")
    const beatEl = target.closest(".tab-beat")
    if (!beatEl || !onBeatPointer) return
    if (chord && onChordHover) return
    const [m, i] = (beatEl.getAttribute("data-b") ?? "0-0").split("-").map(Number)
    const rowEl = rowRefs.current[rowIndex]
    if (!rowEl) return
    const yIn = event.clientY - rowEl.getBoundingClientRect().top
    const s = Math.max(0, Math.min(5, 5 - Math.round((yIn - lanes.staff) / lanes.gap)))
    onBeatPointer({ m, i, s }, event)
  }

  const chordHover = (event: React.PointerEvent, on: boolean) => {
    if (!onChordHover) return
    const el = (event.target as Element).closest(".tab-chord")
    if (!el || !on) return onChordHover(null)
    onChordHover({ cid: el.getAttribute("data-cid") ?? "", ch: el.getAttribute("data-ch") ?? "", rect: el.getBoundingClientRect() })
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "tab-sheet relative w-full rounded-xl bg-paper text-ink shadow-paper",
        stage ? "px-3 py-5" : "px-2 py-4",
        className
      )}
    >
      {width > 0 &&
        visibleRows.map((row, k) => {
          const ri = k + rowOffset
          const rowLoop = loop && row.measures.some((m) => m.index >= loop.from && m.index <= loop.to) ? loop : null
          return (
            <div
              key={ri}
              ref={(el) => {
                rowRefs.current[k] = el
              }}
              className={cn("relative", onBeatPointer && "cursor-pointer")}
              onPointerDown={(e) => pointer(e, k)}
              onPointerOver={(e) => chordHover(e, true)}
              onPointerOut={(e) => chordHover(e, false)}
            >
              <RowSvg
                row={row}
                song={song}
                lanes={lanes}
                scale={scale}
                labels={labels}
                loop={rowLoop}
                width={Math.max(row.width + 2, width - (stage ? 24 : 16))}
                isFirst={ri === 0}
                showStates={showStates}
              />
              {range &&
                row.measures
                  .filter((m) => m.index >= range.from && m.index <= range.to)
                  .map((m) => (
                    <div
                      key={m.index}
                      aria-hidden
                      className="pointer-events-none absolute rounded-sm bg-[color-mix(in_oklab,var(--brass)_28%,transparent)]"
                      style={{ left: m.x, width: m.width, top: lanes.staff - 6 * scale, height: lanes.gap * 5 + 12 * scale }}
                    />
                  ))}
              {selection && selLoc && selLoc.row === ri && selLoc.lm.beats[selection.i] && (
                <>
                  <div
                    aria-hidden
                    className="pointer-events-none absolute rounded-md bg-primary/14"
                    style={{
                      left: selLoc.lm.beats[selection.i].x,
                      width: selLoc.lm.beats[selection.i].w,
                      top: lanes.chord - 4 * scale,
                      height: lanes.height - lanes.chord,
                    }}
                  />
                  <div
                    aria-hidden
                    className="tab-caret pointer-events-none absolute rounded-[5px] border-2 border-primary shadow-[0_0_14px_2px_var(--glow)]"
                    style={{
                      left: noteX(selLoc.lm.beats[selection.i], scale) - 11 * scale,
                      width: 22 * scale,
                      top: lanes.staff + (5 - selection.s) * lanes.gap - 9 * scale,
                      height: 18 * scale,
                    }}
                  />
                </>
              )}
            </div>
          )
        })}
      {getPositionQ && (
        <div
          ref={cursorRef}
          aria-hidden
          className="tab-cursor pointer-events-none absolute top-0 left-0 w-[3px] rounded-full bg-primary opacity-0 shadow-[0_0_12px_3px_var(--glow)] will-change-transform"
        />
      )}
    </div>
  )
}
