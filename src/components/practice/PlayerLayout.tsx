import type { ReactNode } from "react"
import { Link } from "react-router"
import { ArrowLeftIcon, type LucideIcon } from "lucide-react"

import { StageBadge } from "@/components/practice/PracticeTools"
import { useBeatPulse } from "@/components/practice/Transport"
import { cn } from "@/lib/utils"
import type { TransportOwner } from "@/features/metronome/transport"
import type { Stage } from "@/features/progressions/trilhas"

/** Cabeçalho compacto dos players: voltar, nível, título, objetivo e ações. */
export function PlayerHeader({
  back,
  level,
  title,
  goal,
  styleOf,
  chips,
  actions,
}: {
  back: { href: string; label: string }
  level?: { level: number; title: string; stage: Stage }
  title: ReactNode
  goal?: string
  styleOf?: string[]
  chips?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="flex flex-col gap-4">
      <Link
        to={back.href}
        className="flex w-fit items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeftIcon className="size-4" aria-hidden />
        {back.label}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="min-w-0">
          {level && (
            <p className="flex flex-wrap items-center gap-3 font-display text-xl font-bold text-primary">
              Nível {level.level}: {level.title}
              <StageBadge stage={level.stage} className="font-sans" />
            </p>
          )}
          <h1 className="mt-1 font-display text-5xl leading-[0.95] font-extrabold tracking-tight md:text-6xl">
            {title}
          </h1>
          {goal && (
            <p className="mt-3 max-w-[64ch] text-muted-foreground">{goal}</p>
          )}
          {styleOf && styleOf.length > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              No estilo de{" "}
              <span className="font-semibold text-foreground">
                {styleOf.join(", ")}
              </span>
            </p>
          )}
          {chips && (
            <ul
              aria-label="Características"
              className="mt-4 flex flex-wrap gap-2"
            >
              {chips}
            </ul>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  )
}

/**
 * Palco à esquerda, console à direita (preso no topo ao rolar). Em telas
 * menores, o console desce para depois do palco.
 */
export function StudioGrid({
  stage,
  console: consolePanel,
}: {
  stage: ReactNode
  console: ReactNode
}) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="flex min-w-0 flex-col gap-6">{stage}</div>
      <aside
        aria-label="Ajustes do exercício"
        className="flex flex-col gap-4 xl:sticky xl:top-6 xl:max-h-[calc(100svh-3rem)] xl:overflow-y-auto xl:pb-24"
      >
        {consolePanel}
      </aside>
    </div>
  )
}

/** Grupo de ajustes do console. */
export function ConsoleGroup({
  title,
  children,
  className,
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "flex flex-col gap-5 rounded-2xl border border-border/60 bg-rail/70 p-5",
        className
      )}
    >
      <h2 className="font-display text-xl leading-none font-bold text-foreground/90">
        {title}
      </h2>
      {children}
    </section>
  )
}

/** Aviso compacto (afinação, capotraste). */
export function Notice({
  icon: Icon,
  title,
  children,
  tone = "info",
  action,
}: {
  icon: LucideIcon
  title: ReactNode
  children?: ReactNode
  tone?: "info" | "warn"
  action?: ReactNode
}) {
  return (
    <div
      role={tone === "warn" ? "alert" : undefined}
      className={cn(
        "flex gap-3 rounded-2xl border p-4 text-sm",
        tone === "info" && "border-primary/30 bg-primary/[0.06]",
        tone === "warn" && "border-off-tune/45 bg-off-tune/[0.08]"
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "info" ? "text-primary" : "text-off-tune"
        )}
      />
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <p className="font-semibold">{title}</p>
        {children && <div className="text-muted-foreground">{children}</div>}
        {action}
      </div>
    </div>
  )
}

/** Brilho âmbar atrás do acorde atual, pulsando no tempo. */
export function StageGlow({
  owner,
  className,
}: {
  owner: TransportOwner
  className?: string
}) {
  const ref = useBeatPulse(owner)
  return (
    <span
      ref={ref}
      aria-hidden
      className={cn(
        "pointer-events-none absolute -z-10 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--primary)_32%,transparent),transparent)] opacity-0",
        className
      )}
    />
  )
}
