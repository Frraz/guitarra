/**
 * Mostrador analógico (estilo VU de amplificador): ponteiro de −50 a +50 cents,
 * faixa verde de ±5 cents. O pivô fica abaixo da janela, como nos medidores reais,
 * e os números ficam por fora do arco para o ponteiro nunca cobri-los.
 *
 * O ponteiro é animado por uma mola (como a agulha de um VU de verdade) num
 * requestAnimationFrame próprio, lendo o valor atual por `readCents` — sem
 * passar pelo React a cada quadro, por isso fica fluido.
 */
import { useEffect, useRef } from "react"

/** frequência natural da mola (rad/s): maior = mais rápida */
const SPRING_W = 16

const W = 420
const H = 178
const CX = W / 2
const CY = 262
const SPAN_DEG = 42
const IN_TUNE_CENTS = 5

const R_SCALE = 204
const R_LABEL = 226

const rad = (deg: number) => (deg * Math.PI) / 180
const angleFor = (cents: number) => (Math.max(-50, Math.min(50, cents)) / 50) * SPAN_DEG

function polar(r: number, deg: number) {
  return { x: CX + r * Math.sin(rad(deg)), y: CY - r * Math.cos(rad(deg)) }
}

function arcPath(r: number, fromDeg: number, toDeg: number) {
  const a = polar(r, fromDeg)
  const b = polar(r, toDeg)
  return `M ${a.x} ${a.y} A ${r} ${r} 0 0 1 ${b.x} ${b.y}`
}

const TICKS = Array.from({ length: 21 }, (_, i) => -50 + i * 5)
const LABELS = [-50, -25, 0, 25, 50]

/** Anima um valor com mola criticamente amortecida, chamando `apply` a cada quadro. */
function useSpring(read: () => number | null, apply: (value: number, present: boolean) => void) {
  const readRef = useRef(read)
  const applyRef = useRef(apply)
  useEffect(() => {
    readRef.current = read
    applyRef.current = apply
  })
  useEffect(() => {
    let x = 0
    let v = 0
    let last = performance.now()
    let raf = 0
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const target = readRef.current()
      const goal = target === null ? 0 : Math.max(-60, Math.min(60, target))
      // x'' = -w²(x - alvo) - 2w x'  (sem oscilar, mas rápido)
      const a = -SPRING_W * SPRING_W * (x - goal) - 2 * SPRING_W * v
      v += a * dt
      x += v * dt
      applyRef.current(x, target !== null)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
}

export function TunerGauge({
  readCents,
  active,
  inTune,
}: {
  /** desvio atual em cents, lido a cada quadro (null = sem nota) */
  readCents: () => number | null
  active: boolean
  inTune: boolean
}) {
  const needle = useRef<SVGGElement>(null)
  useSpring(readCents, (value, present) => {
    const el = needle.current
    if (!el) return
    el.style.transform = `rotate(${angleFor(value)}deg)`
    el.style.opacity = present ? "1" : "0.22"
  })
  const flat = polar(R_SCALE - 8, -SPAN_DEG - 7)
  const sharp = polar(R_SCALE - 8, SPAN_DEG + 7)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden>
      {/* faixa de afinado, por baixo das marcações */}
      <path
        d={arcPath(R_SCALE - 9, angleFor(-IN_TUNE_CENTS), angleFor(IN_TUNE_CENTS))}
        stroke="var(--in-tune)"
        strokeWidth={18}
        fill="none"
        opacity={inTune ? 0.95 : 0.4}
        className={inTune ? "motion-safe:animate-[tuner-breathe_1.6s_ease-in-out_infinite]" : undefined}
        style={{ transition: "opacity 200ms" }}
      />
      {/* escala */}
      <path d={arcPath(R_SCALE, -SPAN_DEG, SPAN_DEG)} stroke="var(--ink)" strokeWidth={1.6} fill="none" />
      {TICKS.map((c) => {
        const major = c % 25 === 0
        const mid = c % 10 === 0
        const inner = polar(major ? 184 : mid ? 191 : 196, angleFor(c))
        const outer = polar(R_SCALE, angleFor(c))
        return (
          <line
            key={c}
            x1={inner.x}
            y1={inner.y}
            x2={outer.x}
            y2={outer.y}
            stroke="var(--ink)"
            strokeWidth={major ? 2.6 : 1.3}
          />
        )
      })}
      {LABELS.map((c) => {
        const p = polar(R_LABEL, angleFor(c))
        return (
          <text
            key={c}
            x={p.x}
            y={p.y}
            textAnchor="middle"
            dy="0.35em"
            fontSize={15}
            fontWeight={600}
            fontFamily="var(--font-sans)"
            fill="var(--ink)"
            opacity={0.75}
          >
            {c > 0 ? `+${c}` : c < 0 ? `−${Math.abs(c)}` : "0"}
          </text>
        )
      })}
      <text x={flat.x} y={flat.y} textAnchor="middle" dy="0.35em" fontSize={24} fontWeight={700} fill="var(--ink)">
        ♭
      </text>
      <text x={sharp.x} y={sharp.y} textAnchor="middle" dy="0.35em" fontSize={24} fontWeight={700} fill="var(--ink)">
        ♯
      </text>
      <text
        x={W - 18}
        y={H - 14}
        textAnchor="end"
        fontSize={13}
        fontFamily="var(--font-sans)"
        fill="var(--ink)"
        opacity={0.5}
      >
        cents
      </text>

      {/* ponteiro */}
      <g
        ref={needle}
        style={{
          transformOrigin: `${CX}px ${CY}px`,
          transition: "opacity 300ms",
          opacity: active ? 1 : 0.22,
        }}
      >
        <line x1={CX} y1={CY - 95} x2={CX} y2={CY - 212} stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" />
        <line x1={CX} y1={CY - 188} x2={CX} y2={CY - 212} stroke="var(--finger)" strokeWidth={3.6} strokeLinecap="round" />
      </g>
    </svg>
  )
}

const TRAIL = 120
const TRAIL_W = 420
const TRAIL_H = 44

/**
 * Rastro dos últimos ~2 segundos de leitura: mostra para onde a corda está indo
 * enquanto você gira a tarraxa (como a fita dos afinadores de estúdio).
 */
export function CentsTrail({ readCents }: { readCents: () => number | null }) {
  const path = useRef<SVGPolylineElement>(null)
  const dot = useRef<SVGCircleElement>(null)
  const readRef = useRef(readCents)
  useEffect(() => {
    readRef.current = readCents
  })
  useEffect(() => {
    const history: (number | null)[] = []
    let raf = 0
    const y = (c: number) => TRAIL_H / 2 - (Math.max(-50, Math.min(50, c)) / 50) * (TRAIL_H / 2 - 4)
    const frame = () => {
      history.push(readRef.current())
      if (history.length > TRAIL) history.shift()
      const points: string[] = []
      history.forEach((c, i) => {
        if (c !== null) points.push(`${(i / (TRAIL - 1)) * TRAIL_W},${y(c)}`)
      })
      path.current?.setAttribute("points", points.join(" "))
      const lastValue = history[history.length - 1]
      if (dot.current) {
        dot.current.setAttribute("cy", String(lastValue === null || lastValue === undefined ? TRAIL_H / 2 : y(lastValue)))
        dot.current.style.opacity = lastValue === null || lastValue === undefined ? "0" : "1"
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <svg viewBox={`0 0 ${TRAIL_W} ${TRAIL_H}`} preserveAspectRatio="none" className="block h-11 w-full" aria-hidden>
      <rect x={0} y={TRAIL_H / 2 - 3} width={TRAIL_W} height={6} fill="var(--in-tune)" opacity={0.25} />
      <line x1={0} x2={TRAIL_W} y1={TRAIL_H / 2} y2={TRAIL_H / 2} stroke="var(--ink)" strokeWidth={1} opacity={0.35} />
      <polyline
        ref={path}
        fill="none"
        stroke="var(--finger)"
        strokeWidth={2.4}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle ref={dot} cx={TRAIL_W - 3} cy={TRAIL_H / 2} r={4} fill="var(--finger)" />
    </svg>
  )
}
