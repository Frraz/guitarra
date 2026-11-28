import { useRef, useState } from "react"

import { cn } from "@/lib/utils"

import { stringNumber, type Pos } from "./fretboard"

/**
 * Braço da guitarra na horizontal, como na tablatura: 1ª corda (Mi agudo) em
 * cima. Pontos marcam notas: escala, tônica, notas do acorde atual, a nota que
 * está tocando agora e acertos/erros no jogo das notas.
 */

export type DotKind =
  "scale" | "root" | "chord" | "active" | "hit" | "miss" | "ghost"

export type Dot = Pos & { kind: DotKind; label?: string }

const STRING_GAP = 22
const TOP = 16
const LEFT = 34
const FRET_W = 52
const OPEN_W = 30
const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21]

const FILL: Record<DotKind, string> = {
  scale: "var(--muted-foreground)",
  root: "var(--primary)",
  chord: "var(--in-tune)",
  active: "var(--primary)",
  hit: "var(--in-tune)",
  miss: "var(--off-tune)",
  ghost: "transparent",
}

const TEXT: Record<DotKind, string> = {
  scale: "var(--background)",
  root: "var(--primary-foreground)",
  chord: "var(--ink)",
  active: "var(--primary-foreground)",
  hit: "var(--ink)",
  miss: "var(--ink)",
  ghost: "var(--muted-foreground)",
}

export function Fretboard({
  from = 0,
  to = 15,
  dots,
  onPick,
  label,
  className,
}: {
  from?: number
  to?: number
  dots: Dot[]
  /** torna as casas clicáveis (jogo das notas) */
  onPick?: (pos: Pos) => void
  label: string
  className?: string
}) {
  const showOpen = from === 0
  const first = Math.max(1, from)
  const cells = to - first + 1
  const neckX = LEFT + (showOpen ? OPEN_W : 0)
  const width = neckX + cells * FRET_W + 8
  const height = TOP * 2 + STRING_GAP * 5 + 18
  const y = (string: number) => TOP + (5 - string) * STRING_GAP
  const x = (fret: number) =>
    fret === 0 ? LEFT + OPEN_W / 2 : neckX + (fret - first + 0.5) * FRET_W
  const neckTop = TOP - 8
  const neckBottom = y(0) + 8
  const midY = (neckTop + neckBottom) / 2

  // teclado: uma casa por vez recebe o foco (setas andam, Enter/Espaço escolhem)
  const svgRef = useRef<SVGSVGElement>(null)
  const [cursor, setCursor] = useState<Pos>({
    string: 0,
    fret: showOpen ? 0 : first,
  })
  const moveCursor = (next: Pos) => {
    const minFret = showOpen ? 0 : first
    const pos = {
      string: Math.min(5, Math.max(0, next.string)),
      fret: Math.min(to, Math.max(minFret, next.fret)),
    }
    setCursor(pos)
    svgRef.current
      ?.querySelector<SVGRectElement>(`[data-cell="${pos.string}-${pos.fret}"]`)
      ?.focus()
  }
  const onCellKey = (event: React.KeyboardEvent, pos: Pos) => {
    const moves: Record<string, Pos> = {
      ArrowLeft: { string: pos.string, fret: pos.fret - 1 },
      ArrowRight: { string: pos.string, fret: pos.fret + 1 },
      ArrowUp: { string: pos.string + 1, fret: pos.fret },
      ArrowDown: { string: pos.string - 1, fret: pos.fret },
    }
    if (moves[event.key]) {
      event.preventDefault()
      moveCursor(moves[event.key])
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      onPick?.(pos)
    }
  }

  // ordem de desenho: o ponto ativo por cima de tudo
  const ordered = [...dots].sort(
    (a, b) => Number(a.kind === "active") - Number(b.kind === "active")
  )

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      role={onPick ? "group" : "img"}
      aria-label={label}
      className={cn("block h-auto w-full select-none", className)}
    >
      {/* madeira do braço */}
      <rect
        x={neckX}
        y={neckTop}
        width={cells * FRET_W}
        height={neckBottom - neckTop}
        rx={4}
        fill="var(--rail)"
      />

      {/* marcações (bolinhas do braço) */}
      {Array.from({ length: cells }, (_, i) => first + i).map((fret) => {
        const cx = neckX + (fret - first + 0.5) * FRET_W
        if (fret === 12 || fret === 24)
          return (
            <g key={`in-${fret}`} fill="var(--muted)">
              <circle cx={cx} cy={(y(1) + y(2)) / 2} r={5} />
              <circle cx={cx} cy={(y(3) + y(4)) / 2} r={5} />
            </g>
          )
        return INLAYS.includes(fret) ? (
          <circle
            key={`in-${fret}`}
            cx={cx}
            cy={midY}
            r={5}
            fill="var(--muted)"
          />
        ) : null
      })}

      {/* trastes */}
      {Array.from({ length: cells + 1 }, (_, i) => (
        <line
          key={`f-${i}`}
          x1={neckX + i * FRET_W}
          x2={neckX + i * FRET_W}
          y1={neckTop}
          y2={neckBottom}
          stroke={
            i === 0 && showOpen ? "var(--paper)" : "var(--muted-foreground)"
          }
          strokeOpacity={i === 0 && showOpen ? 0.9 : 0.45}
          strokeWidth={i === 0 && showOpen ? 5 : 2}
        />
      ))}

      {/* cordas: mais grossas embaixo */}
      {Array.from({ length: 6 }, (_, s) => (
        <g key={`s-${s}`}>
          <line
            x1={showOpen ? LEFT : neckX}
            x2={neckX + cells * FRET_W}
            y1={y(s)}
            y2={y(s)}
            stroke="var(--foreground)"
            strokeOpacity={0.55}
            strokeWidth={0.8 + (5 - s) * 0.25 + (s === 0 ? 0.6 : 0)}
          />
          <text
            x={LEFT - 22}
            y={y(s)}
            dy="0.35em"
            textAnchor="middle"
            fontSize={11}
            fontWeight={700}
            fill="var(--muted-foreground)"
            fontFamily="var(--font-sans)"
          >
            {stringNumber(s)}
          </text>
        </g>
      ))}

      {/* números das casas */}
      {Array.from({ length: cells }, (_, i) => first + i).map((fret) => (
        <text
          key={`n-${fret}`}
          x={neckX + (fret - first + 0.5) * FRET_W}
          y={height - 4}
          textAnchor="middle"
          fontSize={11}
          fontWeight={
            [3, 5, 7, 9, 12, 15, 17, 19, 21].includes(fret) ? 800 : 500
          }
          fill="var(--muted-foreground)"
          fontFamily="var(--font-sans)"
        >
          {fret}
        </text>
      ))}

      {/* casas clicáveis */}
      {onPick &&
        Array.from({ length: 6 }, (_, s) =>
          Array.from({ length: cells + (showOpen ? 1 : 0) }, (_, i) => {
            const fret = showOpen ? i : first + i
            const cx = x(fret)
            const w = fret === 0 ? OPEN_W : FRET_W
            return (
              <rect
                key={`hit-${s}-${fret}`}
                data-cell={`${s}-${fret}`}
                role="button"
                tabIndex={cursor.string === s && cursor.fret === fret ? 0 : -1}
                aria-label={`${stringNumber(s)}ª corda, ${fret === 0 ? "solta" : `casa ${fret}`}`}
                x={cx - w / 2 + 1}
                y={y(s) - STRING_GAP / 2 + 1}
                width={w - 2}
                height={STRING_GAP - 2}
                rx={4}
                fill="transparent"
                className="cursor-pointer outline-none hover:fill-[color-mix(in_oklab,var(--primary)_18%,transparent)] focus-visible:fill-[color-mix(in_oklab,var(--primary)_22%,transparent)] focus-visible:stroke-primary focus-visible:[stroke-width:2]"
                onFocus={() => setCursor({ string: s, fret })}
                onKeyDown={(e) => onCellKey(e, { string: s, fret })}
                onClick={() => onPick({ string: s, fret })}
              />
            )
          })
        )}

      {/* pontos */}
      {ordered
        .filter((d) => d.fret >= from && d.fret <= to)
        .map((d) => {
          const cx = x(d.fret)
          const cy = y(d.string)
          const active = d.kind === "active"
          const r = active ? 11 : 9.5
          return (
            <g key={`${d.string}-${d.fret}-${d.kind}`} pointerEvents="none">
              {active && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={16}
                  fill="var(--primary)"
                  opacity={0.28}
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={FILL[d.kind]}
                stroke={
                  d.kind === "ghost"
                    ? "var(--muted-foreground)"
                    : d.kind === "root"
                      ? "var(--paper)"
                      : "none"
                }
                strokeWidth={d.kind === "ghost" ? 1.5 : 1.2}
                strokeDasharray={d.kind === "ghost" ? "3 2" : undefined}
              />
              {d.label && (
                <text
                  x={cx}
                  y={cy}
                  dy="0.36em"
                  textAnchor="middle"
                  fontSize={d.label.length > 2 ? 8.5 : 10.5}
                  fontWeight={800}
                  fill={TEXT[d.kind]}
                  fontFamily="var(--font-sans)"
                >
                  {d.label}
                </text>
              )}
            </g>
          )
        })}
    </svg>
  )
}

/** Legenda das cores do braço. */
export function FretboardLegend({
  kinds,
}: {
  kinds: { kind: DotKind; text: string }[]
}) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
      {kinds.map(({ kind, text }) => (
        <li key={kind} className="flex items-center gap-2">
          <span
            aria-hidden
            className="inline-block size-3.5 rounded-full"
            style={{
              background: FILL[kind],
              border:
                kind === "ghost"
                  ? "1.5px dashed var(--muted-foreground)"
                  : undefined,
              outline: kind === "root" ? "1.5px solid var(--paper)" : undefined,
            }}
          />
          {text}
        </li>
      ))}
    </ul>
  )
}
