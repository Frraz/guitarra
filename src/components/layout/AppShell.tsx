import { GaugeIcon, GuitarIcon, HouseIcon, ListMusicIcon, MetronomeIcon, ZapIcon, type LucideIcon } from "lucide-react"
import { NavLink, Outlet, ScrollRestoration } from "react-router"

import { cn } from "@/lib/utils"
import { useTransport, type TransportOwner } from "@/features/metronome/transport"

type NavItem = { to: string; label: string; icon: LucideIcon; owner?: TransportOwner; end?: boolean }

const NAV: NavItem[] = [
  { to: "/", label: "Início", icon: HouseIcon, end: true },
  { to: "/progressoes", label: "Progressões", icon: ListMusicIcon, owner: "progression" },
  { to: "/solo", label: "Solo", icon: ZapIcon, owner: "solo" },
  { to: "/acordes", label: "Acordes", icon: GuitarIcon },
  { to: "/metronomo", label: "Metrônomo", icon: MetronomeIcon, owner: "metronome" },
  { to: "/afinador", label: "Afinador", icon: GaugeIcon },
]

/** Palheta de guitarra — a marca do app. */
function PickMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 36" aria-hidden className={className}>
      <path
        d="M16 35c-2.6 0-13.8-14.6-14.9-22C.3 7.4 6.6 1 16 1s15.7 6.4 14.9 12C29.8 20.4 18.6 35 16 35Z"
        fill="var(--primary)"
      />
      <path
        d="M16 31c-1.6 0-9.9-11.5-10.7-17.4C4.7 9.3 9.4 5 16 5"
        fill="none"
        stroke="rgb(255 255 255 / 0.35)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Luz-piloto: acesa quando aquela seção está tocando o metrônomo. */
function PilotLight({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "ml-auto size-2 rounded-full transition-all",
        on ? "bg-primary shadow-[0_0_10px_2px_var(--primary)]" : "bg-transparent"
      )}
    />
  )
}

export function AppShell() {
  const { playing, owner } = useTransport()

  return (
    <>
      <div className="flex min-h-svh">
        {/* trilho lateral (desktop) */}
        <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r border-border/70 bg-rail px-4 py-6 md:flex">
          <NavLink to="/" className="flex items-center gap-2.5 rounded-lg px-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <PickMark className="h-8 w-7" />
            <span className="font-display text-3xl font-extrabold tracking-tight">Guitarra</span>
          </NavLink>
          <p className="mt-1 px-2 text-sm text-muted-foreground">Seu estúdio de prática</p>

          <nav aria-label="Seções" className="mt-10 flex flex-col gap-1">
            {NAV.map(({ to, label, icon: Icon, owner: itemOwner, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.95rem] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground",
                    isActive &&
                      "bg-muted text-foreground before:absolute before:inset-y-2 before:-left-4 before:w-1 before:rounded-r before:bg-primary"
                  )
                }
              >
                <Icon className="size-5" aria-hidden />
                {label}
                <PilotLight on={playing && owner === itemOwner} />
              </NavLink>
            ))}
          </nav>

          <p className="mt-auto px-2 text-xs leading-relaxed text-muted-foreground/80">
            Afine antes de praticar. Comece devagar no metrônomo e só acelere quando as trocas saírem limpas.
          </p>
        </aside>

        <main className="wood-grain min-w-0 flex-1 pb-24 md:pb-0">
          <Outlet />
        </main>

        {/* barra inferior (telas pequenas) */}
        <nav
          aria-label="Seções"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-border/70 bg-rail/95 backdrop-blur md:hidden"
        >
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center gap-1 py-2.5 text-xs font-medium text-muted-foreground",
                  isActive && "text-primary"
                )
              }
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
      <ScrollRestoration />
    </>
  )
}

/** Cabeçalho padrão das páginas. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-5xl font-extrabold tracking-tight md:text-6xl">{title}</h1>
        {description && <p className="mt-2 max-w-[62ch] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
