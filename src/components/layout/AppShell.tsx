import {
  GaugeIcon,
  GuitarIcon,
  HouseIcon,
  ListMusicIcon,
  MetronomeIcon,
  MusicIcon,
  ShieldIcon,
  SquareIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react"
import { MotionConfig, motion } from "motion/react"
import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useMatch,
} from "react-router"
import { Toaster } from "sonner"

import { useBeatPulse } from "@/components/practice/Transport"
import { Button } from "@/components/ui/button"
import { SLIDE } from "@/components/ui/segmented"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import {
  stopTransport,
  useTransport,
  type TransportOwner,
} from "@/features/metronome/transport"
import { useConta } from "@/features/conta/api"
import { useSettings } from "@/stores/settings"

import { PickMark } from "./PickMark"

export { PageHeader } from "./Page"

type NavItem = {
  to: string
  label: string
  icon: LucideIcon
  owner?: TransportOwner
  end?: boolean
  mobile?: boolean
}

const NAV: NavItem[] = [
  { to: "/", label: "Início", icon: HouseIcon, end: true, mobile: true },
  {
    to: "/progressoes",
    label: "Progressões",
    icon: ListMusicIcon,
    owner: "progression",
    mobile: true,
  },
  {
    to: "/repertorio",
    label: "Repertório",
    icon: MusicIcon,
    owner: "repertorio",
    mobile: true,
  },
  { to: "/solo", label: "Solo", icon: ZapIcon, owner: "solo", mobile: true },
  // no celular, os acordes aparecem dentro dos players; o menu de baixo tem só 5 lugares
  { to: "/acordes", label: "Acordes", icon: GuitarIcon },
  {
    to: "/metronomo",
    label: "Metrônomo",
    icon: MetronomeIcon,
    owner: "metronome",
    mobile: true,
  },
  { to: "/afinador", label: "Afinador", icon: GaugeIcon },
]

const OWNER_LABEL: Record<TransportOwner, string> = {
  metronome: "Metrônomo",
  progression: "Progressão",
  solo: "Solo",
  repertorio: "Repertório",
}

/** Luz-piloto: acende no tempo quando aquela seção está tocando. */
function PilotLight({
  owner,
  on,
  className,
}: {
  owner: TransportOwner | undefined
  on: boolean
  className?: string
}) {
  const pulse = useBeatPulse(owner ?? "any")
  return (
    <span
      aria-hidden
      className={cn(
        "relative size-2 rounded-full",
        on ? "bg-primary/45" : "bg-transparent",
        className
      )}
    >
      {on && (
        <span
          ref={pulse}
          className="absolute inset-0 rounded-full bg-primary opacity-60 shadow-[0_0_10px_3px_var(--glow)]"
        />
      )}
    </span>
  )
}

/** Rodapé do menu: o que está tocando agora, ou a dica do dia a dia. */
function NowPlaying() {
  const { playing, owner, progression } = useTransport()
  const bpm = useSettings((s) =>
    owner === "metronome"
      ? s.bpm
      : progression
        ? (s.progressionBpms[progression.id] ?? progression.defaultBpm)
        : 0
  )
  if (!playing || !owner)
    return (
      <p className="hidden px-2 text-xs leading-relaxed text-muted-foreground/80 lg:block">
        Afine antes de praticar. Comece devagar e só acelere quando as trocas
        saírem limpas.
      </p>
    )
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-border/70 bg-surface-1 p-2 lg:flex-row lg:gap-3 lg:p-3">
      <PilotLight owner={owner} on className="shrink-0" />
      <div className="hidden min-w-0 flex-1 lg:block">
        <p className="truncate text-sm font-semibold">
          {owner === "metronome"
            ? OWNER_LABEL[owner]
            : (progression?.title ?? OWNER_LABEL[owner])}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          Tocando a {bpm} BPM
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => stopTransport()}
        aria-label="Parar"
      >
        <SquareIcon className="fill-current" />
      </Button>
    </div>
  )
}

function SideNav() {
  const { playing, owner } = useTransport()
  return (
    <aside className="sticky top-0 hidden h-svh w-[4.75rem] shrink-0 flex-col border-r border-border/70 bg-rail px-3 py-6 md:flex lg:w-64 lg:px-4">
      <NavLink
        to="/"
        aria-label="Guitarra, início"
        className="flex items-center justify-center gap-2.5 rounded-lg px-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 lg:justify-start lg:px-2"
      >
        <PickMark className="h-8 w-7 shrink-0" />
        <span className="hidden font-display text-3xl font-extrabold tracking-tight lg:inline">
          Guitarra
        </span>
      </NavLink>
      <p className="mt-1 hidden px-2 text-sm text-muted-foreground lg:block">
        Seu estúdio de prática
      </p>

      <div aria-hidden className="rule-brass mt-8 h-px" />

      <nav aria-label="Seções" className="mt-6 flex flex-col gap-1">
        {NAV.map((item) => (
          <SideNavItem
            key={item.to}
            item={item}
            lit={playing && owner === item.owner && item.owner !== undefined}
          />
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-4">
        <NowPlaying />
        <AccountLink />
      </div>
    </aside>
  )
}

/** Rodapé do menu: a conta aberta (e o painel, para o administrador). */
function AccountLink() {
  const conta = useConta((s) => s.conta)
  const isActive = useMatch({ path: "/conta" }) !== null
  const adminActive = useMatch({ path: "/admin" }) !== null
  if (!conta) return null
  return (
    <div className="flex flex-col gap-1 border-t border-border/60 pt-4">
      {conta.admin && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              to="/admin"
              aria-label="Administração"
              aria-current={adminActive ? "page" : undefined}
              className={cn(
                "flex h-10 items-center justify-center gap-3 rounded-lg text-sm font-medium text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 lg:justify-start lg:px-3",
                adminActive && "bg-surface-3 text-foreground"
              )}
            >
              <ShieldIcon className={cn("size-[1.1rem] shrink-0", adminActive && "text-primary")} aria-hidden />
              <span aria-hidden className="hidden lg:inline">
                Administração
              </span>
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right" className="lg:hidden">
            Administração
          </TooltipContent>
        </Tooltip>
      )}
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            to="/conta"
            aria-label={`Minha conta (${conta.usuario})`}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center justify-center gap-3 rounded-lg p-1.5 outline-none transition-colors duration-150 hover:bg-surface-2 focus-visible:ring-3 focus-visible:ring-ring/50 lg:justify-start lg:px-2",
              isActive && "bg-surface-3"
            )}
          >
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/45 bg-primary/12 font-display text-lg font-bold text-primary uppercase"
            >
              {conta.usuario[0]}
            </span>
            <span aria-hidden className="hidden min-w-0 lg:block">
              <span className="block truncate text-sm font-semibold">{conta.usuario}</span>
              <span className="block truncate text-xs text-muted-foreground">{conta.email}</span>
            </span>
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right" className="lg:hidden">
          Minha conta
        </TooltipContent>
      </Tooltip>
    </div>
  )
}

function SideNavItem({ item, lit }: { item: NavItem; lit: boolean }) {
  const { to, label, icon: Icon, owner, end } = item
  const isActive = useMatch({ path: to, end: end ?? false }) !== null
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to={to}
          aria-label={label}
          aria-current={isActive ? "page" : undefined}
          className={cn(
            "relative flex h-11 items-center justify-center gap-3 rounded-lg text-[0.95rem] font-medium text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 lg:justify-start lg:px-3",
            isActive && "text-foreground"
          )}
        >
          {isActive && (
            <motion.span
              layoutId="nav-pill"
              transition={SLIDE}
              aria-hidden
              className="absolute inset-0 rounded-lg bg-surface-3 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--brass)_22%,transparent)]"
            />
          )}
          <Icon
            className={cn(
              "relative size-5 shrink-0",
              isActive && "text-primary"
            )}
            aria-hidden
          />
          <span aria-hidden className="relative hidden lg:inline">
            {label}
          </span>
          <span className="absolute top-2 right-2 flex lg:static lg:ml-auto">
            <PilotLight owner={owner} on={lit} />
          </span>
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right" className="lg:hidden">
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

function BottomNav() {
  return (
    <nav
      aria-label="Seções"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border/70 bg-rail/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {NAV.filter((n) => n.mobile).map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              "flex h-[4.25rem] flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground outline-none focus-visible:bg-muted focus-visible:text-foreground",
              isActive && "text-primary"
            )
          }
        >
          <Icon className="size-5" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

export function AppShell() {
  const { pathname } = useLocation()
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={350}>
        <div className="flex min-h-svh">
          <SideNav />
          <main className="wood-grain min-w-0 flex-1 pb-24 md:pb-0">
            {/* troca de tela: entra rápido, sem coreografia */}
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            >
              <Outlet />
            </motion.div>
          </main>
          <BottomNav />
        </div>
        <Toaster
          theme="dark"
          position="bottom-right"
          mobileOffset={{ bottom: "5.5rem" }}
          toastOptions={{
            classNames: {
              toast:
                "!bg-popover !text-popover-foreground !border-border !shadow-lift !font-sans",
              actionButton:
                "!bg-primary !text-primary-foreground !font-semibold",
              description: "!text-muted-foreground",
            },
          }}
        />
        <ScrollRestoration />
      </TooltipProvider>
    </MotionConfig>
  )
}
