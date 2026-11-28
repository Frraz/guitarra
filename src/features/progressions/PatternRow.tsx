import { cn } from "@/lib/utils"

import { handMotion, type Meter, type Step } from "./patterns"

/** Como cada passo aparece na levada. */
const STEP_VIEW: Record<
  Step,
  { symbol: string; tag?: string; label: string; legend?: string }
> = {
  x: { symbol: "↓", label: "para baixo", legend: "Palhetada para baixo" },
  X: {
    symbol: "↓",
    tag: "forte",
    label: "para baixo com acento",
    legend: "Acento: palhetada para baixo mais forte",
  },
  u: {
    symbol: "↑",
    label: "para cima",
    legend: "Palhetada para cima (só as cordas agudas)",
  },
  m: {
    symbol: "↓",
    tag: "PM",
    label: "para baixo abafada",
    legend:
      "Palm mute: lateral da mão direita encostada nas cordas, perto da ponte",
  },
  n: { symbol: "↑", tag: "PM", label: "para cima abafada" },
  k: {
    symbol: "✕",
    label: "abafado percussivo",
    legend: 'Abafado: afrouxe a mão esquerda e palhete; sai só um "tchk"',
  },
  b: {
    symbol: "B",
    tag: "baixo",
    label: "baixo",
    legend: "Baixo: só a nota mais grave do acorde",
  },
  "1": {
    symbol: "1",
    tag: "corda",
    label: "1ª corda",
    legend: "Dedilhado: toque só a corda com esse número (1ª, 2ª, 3ª)",
  },
  "2": { symbol: "2", tag: "corda", label: "2ª corda" },
  "3": { symbol: "3", tag: "corda", label: "3ª corda" },
  p: {
    symbol: "p",
    tag: "pinça",
    label: "pinça",
    legend: "Pinça: as três cordas agudas juntas, com os dedos",
  },
  P: {
    symbol: "P",
    tag: "pinça+B",
    label: "pinça com baixo",
    legend: "Pinça com baixo: polegar no baixo e as três agudas juntas",
  },
  "-": {
    symbol: "·",
    label: "pausa",
    legend: "Não palhete (a mão continua balançando)",
  },
}

const GHOST = { down: "↓", up: "↑" } as const

/** Rótulo de cada tempo: 1 2 3 4, ou 1 e 4 no 6/8. */
function beatLabel(beat: number, meter?: Meter) {
  return meter === "6/8" ? String(beat * 3 + 1) : String(beat + 1)
}

/**
 * Levada de um compasso, agrupada por tempo. O passo atual acende durante a prática.
 */
export function PatternRow({
  steps,
  subdivision,
  activeIndex = -1,
  compact = false,
  meter,
  pendulum = false,
}: {
  steps: Step[]
  subdivision: number
  activeIndex?: number
  compact?: boolean
  meter?: Meter
  /** mostra nas pausas a seta apagada do movimento da mão (pêndulo) */
  pendulum?: boolean
}) {
  const beats = Array.from(
    { length: Math.ceil(steps.length / subdivision) },
    (_, b) => steps.slice(b * subdivision, (b + 1) * subdivision)
  )

  return (
    <div className="flex gap-2" role="img" aria-label={describe(steps)}>
      {beats.map((cells, b) => (
        <div key={b} className="flex min-w-0 flex-1 flex-col gap-1">
          {!compact && (
            <span className="text-center text-xs font-semibold text-muted-foreground">
              {beatLabel(b, meter)}
            </span>
          )}
          <div className="flex gap-1 rounded-lg border border-border/60 bg-rail/70 p-1">
            {cells.map((step, i) => {
              const index = b * subdivision + i
              const on = index === activeIndex
              const view = STEP_VIEW[step]
              const rest = step === "-"
              const ghost =
                rest && pendulum ? handMotion(index, subdivision) : null
              return (
                <span
                  key={i}
                  className={cn(
                    "flex min-w-0 flex-1 flex-col items-center justify-center rounded-md leading-none transition-[background-color,color,transform] duration-75",
                    compact ? "h-9" : "h-12",
                    rest ? "text-muted-foreground/50" : "text-foreground",
                    step === "u" || step === "n" ? "text-primary/90" : null,
                    step === "k" && "text-muted-foreground",
                    step === "X" && "text-primary",
                    on &&
                      !rest &&
                      "scale-105 bg-primary text-primary-foreground",
                    !on && !rest && "bg-surface-3/70",
                    on && rest && "bg-muted"
                  )}
                >
                  <span
                    className={cn(
                      "font-bold",
                      compact ? "text-base" : "text-xl",
                      step === "X" && (compact ? "text-lg" : "text-2xl"),
                      ghost && "font-semibold text-muted-foreground/35",
                      ghost && on && "text-muted-foreground/80"
                    )}
                  >
                    {ghost ? GHOST[ghost] : view.symbol}
                  </span>
                  {view.tag && !compact && (
                    <span className="text-[0.6rem] font-bold tracking-wide uppercase">
                      {view.tag}
                    </span>
                  )}
                  {view.tag === "PM" && compact && (
                    <span className="text-[0.55rem] font-bold">PM</span>
                  )}
                </span>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/** Explica só os símbolos que aparecem na levada. */
export function PatternLegend({
  steps,
  pendulum = false,
}: {
  steps: Step[]
  pendulum?: boolean
}) {
  const used = new Set(steps)
  const items = (Object.keys(STEP_VIEW) as Step[]).filter(
    (step) =>
      STEP_VIEW[step].legend &&
      (used.has(step) ||
        // as variações abafadas e as cordas do dedilhado são explicadas juntas
        (step === "m" && used.has("n")) ||
        (step === "1" && (used.has("2") || used.has("3"))))
  )
  const showGhost = pendulum && used.has("-")
  // com o pêndulo, a seta apagada já explica a pausa
  const shown = showGhost ? items.filter((step) => step !== "-") : items
  if (shown.length <= 1 && !showGhost) return null
  return (
    <ul
      aria-label="Símbolos da levada"
      className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground"
    >
      {showGhost && (
        <li className="flex items-center gap-2">
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-muted px-1 font-semibold text-muted-foreground/50">
            ↑
          </span>
          Seta apagada: a mão passa no ar, sem tocar, e não para de balançar
        </li>
      )}
      {shown.map((step) => (
        <li key={step} className="flex items-center gap-2">
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-muted px-1 font-bold text-foreground">
            {STEP_VIEW[step].symbol}
            {step === "m" && <span className="ml-0.5 text-[0.6rem]">PM</span>}
          </span>
          {STEP_VIEW[step].legend}
        </li>
      ))}
    </ul>
  )
}

function describe(steps: Step[]) {
  const counts = new Map<string, number>()
  for (const step of steps)
    if (step !== "-")
      counts.set(
        STEP_VIEW[step].label,
        (counts.get(STEP_VIEW[step].label) ?? 0) + 1
      )
  if (counts.size === 0) return "Levada do compasso: sem palhetadas."
  return `Levada do compasso: ${[...counts].map(([label, n]) => `${n}× ${label}`).join(", ")}.`
}
