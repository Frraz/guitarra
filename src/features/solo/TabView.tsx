import { cn } from "@/lib/utils"

import { pickDirections, type LeadStep, type Technique } from "./model"

const TECH_LABEL: Record<Technique, string> = {
  h: "h",
  p: "p",
  "/": "/",
  b: "b",
  "~": "~",
}

/**
 * Tablatura: 6 linhas (1ª corda em cima), um compasso de 4 tempos por bloco.
 * Mostra o compasso atual e o seguinte; a nota que soa agora acende.
 * Embaixo, a direção da palhetada alternada (↓ ↑) e as técnicas.
 */
export function TabView({
  steps,
  subdivision,
  activeIndex = -1,
  bars = 2,
  compact = false,
}: {
  steps: LeadStep[]
  subdivision: number
  activeIndex?: number
  /** quantos compassos mostrar */
  bars?: number
  compact?: boolean
}) {
  const perBar = 4 * subdivision
  const totalBars = Math.max(1, Math.ceil(steps.length / perBar))
  const currentBar = activeIndex >= 0 ? Math.floor(activeIndex / perBar) : 0
  const shown = Array.from(
    { length: Math.min(bars, totalBars) },
    (_, i) => (currentBar + i) % totalBars
  )
  const picks = pickDirections(steps)

  return (
    <div
      className={cn("grid gap-3", shown.length > 1 && "lg:grid-cols-2")}
      role="img"
      aria-label={`Tablatura: compasso ${currentBar + 1} de ${totalBars}`}
    >
      {shown.map((bar, i) => (
        <div
          key={`${bar}-${i}`}
          className={cn(
            "flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card/70 p-2",
            i > 0 && activeIndex >= 0 && "opacity-60"
          )}
        >
          <span className="px-1 text-xs text-muted-foreground">
            Compasso {bar + 1} de {totalBars}
          </span>
          <div className="relative">
            {/* linhas das cordas */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 flex flex-col"
            >
              {Array.from({ length: 6 }, (_, s) => (
                <div
                  key={s}
                  className={cn("flex items-center", compact ? "h-5" : "h-6")}
                >
                  <div className="h-px w-full bg-muted-foreground/40" />
                </div>
              ))}
            </div>
            <div className="relative flex">
              {Array.from({ length: 4 }, (_, beat) => (
                <div
                  key={beat}
                  className={cn(
                    "flex min-w-0 flex-1",
                    beat > 0 && "border-l border-muted-foreground/30"
                  )}
                >
                  {Array.from({ length: subdivision }, (_, k) => {
                    const index = bar * perBar + beat * subdivision + k
                    const step = steps[index] ?? null
                    const on = index === activeIndex
                    const pick = picks[index]
                    return (
                      <div
                        key={k}
                        className="flex min-w-0 flex-1 flex-col items-center"
                      >
                        {Array.from({ length: 6 }, (_, row) => {
                          const string = 5 - row
                          const here = step && step.string === string
                          return (
                            <div
                              key={row}
                              className={cn(
                                "flex w-full items-center justify-center",
                                compact ? "h-5" : "h-6"
                              )}
                            >
                              {here && (
                                <span
                                  className={cn(
                                    "relative rounded px-0.5 leading-none font-bold tabular-nums transition-[background-color,color,transform] duration-75",
                                    compact ? "text-xs" : "text-sm",
                                    "bg-card",
                                    on &&
                                      "scale-110 bg-primary text-primary-foreground"
                                  )}
                                >
                                  {step.fret}
                                  {step.tech && (
                                    <span
                                      className={cn(
                                        "absolute -top-2.5 left-1/2 -translate-x-1/2 text-[0.6rem] font-extrabold",
                                        on ? "text-primary" : "text-primary/80"
                                      )}
                                    >
                                      {TECH_LABEL[step.tech]}
                                    </span>
                                  )}
                                </span>
                              )}
                            </div>
                          )
                        })}
                        <span
                          className={cn(
                            "mt-1 text-sm leading-none font-bold",
                            pick === "up"
                              ? "text-primary/80"
                              : "text-muted-foreground",
                            on && "text-primary"
                          )}
                        >
                          {pick === "down"
                            ? "↓"
                            : pick === "up"
                              ? "↑"
                              : step
                                ? "·"
                                : ""}
                        </span>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Explica os símbolos de técnica que aparecem no exercício. */
export function TabLegend({ steps }: { steps: LeadStep[] }) {
  const used = new Set(steps.map((s) => s?.tech).filter(Boolean))
  const items: { tech: Technique; text: string }[] = [
    { tech: "h", text: "hammer-on: o dedo martela a nota, sem palhetar" },
    { tech: "p", text: "pull-off: o dedo puxa a corda ao sair, sem palhetar" },
    { tech: "/", text: "slide: deslize até a nota, sem palhetar" },
    { tech: "b", text: "bend: empurre a corda até soar um tom acima" },
    { tech: "~", text: "vibrato" },
  ]
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
      <li className="flex items-center gap-2">
        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-muted px-1 font-bold text-foreground">
          ↓↑
        </span>
        Palhetada alternada: para baixo e para cima
      </li>
      {items
        .filter((i) => used.has(i.tech))
        .map((i) => (
          <li key={i.tech} className="flex items-center gap-2">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-muted px-1 font-bold text-primary">
              {TECH_LABEL[i.tech]}
            </span>
            {i.text}
          </li>
        ))}
    </ul>
  )
}
