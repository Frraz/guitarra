import { useEffect, useRef, type ReactNode } from "react"
import { Link } from "react-router"
import { Dialog as DialogPrimitive } from "radix-ui"
import {
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HandIcon,
  Maximize2Icon,
  MinusIcon,
  PlayIcon,
  PlusIcon,
  SquareIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Meter } from "@/components/layout/Page"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import {
  useTransport,
  type TransportOwner,
} from "@/features/metronome/transport"
import { BPM_MAX, BPM_MIN, clampBpm } from "@/stores/settings"
import { usePractice } from "@/stores/practice"

/**
 * A "válvula": a cada tempo, o elemento acende e vai apagando até o próximo.
 * É o único movimento que não parte do usuário; marca o pulso da música.
 * Usa WAAPI direto no elemento, sem re-renderizar o React a cada tempo.
 */
export function useBeatPulse<T extends HTMLElement = HTMLSpanElement>(
  owner: TransportOwner | "any" = "any"
) {
  const ref = useRef<T>(null)
  useEffect(() => {
    return useTransport.subscribe((s, prev) => {
      const el = ref.current
      if (!el) return
      if (!s.playing || (owner !== "any" && s.owner !== owner)) {
        if (prev.playing) el.getAnimations().forEach((a) => a.cancel())
        return
      }
      const tick = s.tick
      if (!tick || tick === prev.tick || tick.sub !== 0) return
      const beatMs = 60000 / tick.bpm
      const strong = tick.beat === 0 && !tick.isCountIn
      const peak = tick.isCountIn ? 0.45 : strong ? 1 : 0.7
      el.getAnimations().forEach((a) => a.cancel())
      el.animate([{ opacity: peak }, { opacity: 0.1 }], {
        duration: Math.min(beatMs * 0.9, 900),
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        fill: "forwards",
      })
    })
  }, [owner])
  return ref
}

/** Botão de transporte "válvula": Tocar / Parar, com o brilho pulsando no tempo. */
export function PlayButton({
  active,
  onToggle,
  owner,
  size = "md",
  className,
}: {
  active: boolean
  onToggle: () => void
  owner: TransportOwner
  size?: "md" | "lg" | "xl"
  className?: string
}) {
  const glow = useBeatPulse(owner)
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={cn(
        "group/play relative isolate inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold outline-none select-none",
        "transition-[background-color,color,box-shadow,transform] duration-150 ease-out focus-visible:ring-3 focus-visible:ring-ring/60 active:scale-[0.97]",
        size === "md" &&
          "h-11 px-4 text-base sm:min-w-32 sm:px-5 [&_svg]:size-4",
        size === "lg" && "h-14 min-w-44 px-7 text-lg [&_svg]:size-5",
        size === "xl" && "h-16 min-w-52 px-8 text-xl [&_svg]:size-5",
        active
          ? "bg-surface-3 text-foreground shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_60%,transparent)]"
          : "bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_8px_22px_-10px_var(--glow)] hover:bg-[color-mix(in_oklab,var(--primary),white_10%)]",
        className
      )}
    >
      <span
        ref={glow}
        aria-hidden
        className="pointer-events-none absolute -inset-1 -z-10 rounded-full opacity-0 shadow-[0_0_26px_6px_var(--glow)]"
      />
      {active ? (
        <SquareIcon aria-hidden className="fill-current" />
      ) : (
        <PlayIcon aria-hidden className="fill-current" />
      )}
      {active ? "Parar" : "Tocar"}
    </button>
  )
}

/** Andamento compacto para a doca: − valor + e tap. */
export function BpmStepper({
  bpm,
  onChange,
  onTap,
  tapCount,
}: {
  bpm: number
  onChange: (bpm: number) => void
  onTap: () => void
  tapCount: number
}) {
  return (
    <div
      className="flex items-center gap-1.5"
      role="group"
      aria-label="Andamento"
    >
      <Button
        variant="outline"
        size="icon"
        aria-label="Diminuir 1 BPM"
        disabled={bpm <= BPM_MIN}
        onClick={() => onChange(clampBpm(bpm - 1))}
      >
        <MinusIcon />
      </Button>
      <output
        aria-live="polite"
        className="flex min-w-[4.5rem] items-baseline justify-center gap-1 tabular-nums sm:min-w-[5.5rem]"
      >
        <span className="font-display text-4xl leading-none font-extrabold">
          {bpm}
        </span>
        <span className="text-xs font-semibold text-muted-foreground">BPM</span>
      </output>
      <Button
        variant="outline"
        size="icon"
        aria-label="Aumentar 1 BPM"
        disabled={bpm >= BPM_MAX}
        onClick={() => onChange(clampBpm(bpm + 1))}
      >
        <PlusIcon />
      </Button>
      <Button
        variant="secondary"
        onClick={onTap}
        className="ml-1 hidden min-w-20 sm:inline-flex"
        aria-label="Tap tempo: toque no ritmo"
      >
        <HandIcon data-icon="inline-start" />
        Tap{tapCount > 1 ? ` ×${tapCount}` : ""}
      </Button>
    </div>
  )
}

/** Caminho do BPM inicial até a meta. */
export function GoalMeter({
  bpm,
  start,
  goal,
  className,
}: {
  bpm: number
  start: number
  goal: number
  className?: string
}) {
  const reached = bpm >= goal
  return (
    <div className={cn("flex min-w-40 flex-col gap-1.5", className)}>
      <span
        className={cn(
          "text-xs tabular-nums",
          reached ? "font-semibold text-in-tune" : "text-muted-foreground"
        )}
      >
        {reached ? `Meta de ${goal} BPM alcançada` : `Meta: ${goal} BPM`}
      </span>
      <Meter
        value={bpm}
        min={start}
        max={goal}
        tone={reached ? "ok" : "primary"}
        label="Caminho até a meta de BPM"
      />
    </div>
  )
}

/**
 * Doca do transporte, presa no rodapé enquanto a página rola: tocar, BPM,
 * tap, meta e modo foco sempre à mão.
 */
export function TransportDock({
  owner,
  active,
  onToggle,
  bpm,
  onBpm,
  onTap,
  tapCount,
  goal,
  start,
  status,
  onFocusMode,
}: {
  owner: TransportOwner
  active: boolean
  onToggle: () => void
  bpm: number
  onBpm: (bpm: number) => void
  onTap: () => void
  tapCount: number
  goal?: number
  start?: number
  status: ReactNode
  onFocusMode?: () => void
}) {
  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 md:bottom-4">
      <div
        role="toolbar"
        aria-label="Transporte"
        className="flex flex-wrap items-center gap-x-2 gap-y-3 rounded-2xl border border-border bg-rail/92 px-2.5 py-2.5 shadow-lift backdrop-blur-md sm:gap-x-6 sm:px-4 sm:py-3"
      >
        <PlayButton active={active} onToggle={onToggle} owner={owner} />
        <BpmStepper
          bpm={bpm}
          onChange={onBpm}
          onTap={onTap}
          tapCount={tapCount}
        />
        {goal !== undefined && start !== undefined && (
          <GoalMeter
            bpm={bpm}
            start={start}
            goal={goal}
            className="hidden flex-1 sm:flex lg:max-w-64"
          />
        )}
        <span
          aria-live="polite"
          className="ml-auto hidden font-display text-xl font-bold text-muted-foreground tabular-nums md:block"
        >
          {status}
        </span>
        {onFocusMode && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                onClick={onFocusMode}
                aria-label="Modo foco"
                className="ml-auto max-sm:size-10 max-sm:px-0 md:ml-0"
              >
                <Maximize2Icon data-icon="inline-start" />
                <span className="hidden sm:inline">Modo foco</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              Tela cheia só com o essencial <Kbd>F</Kbd>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  )
}

/** Modo foco: tela cheia, só o essencial. Dialog com foco preso e Esc para sair. */
export function FocusStage({
  open,
  onClose,
  title,
  header,
  footer,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  header?: ReactNode
  footer: ReactNode
  children: ReactNode
}) {
  // tela cheia do navegador enquanto o modo foco está aberto
  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    root.requestFullscreen?.().catch(() => {})
    const onChange = () => {
      if (!document.fullscreenElement) onClose()
    }
    document.addEventListener("fullscreenchange", onChange)
    return () => {
      document.removeEventListener("fullscreenchange", onChange)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [open, onClose])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            "wood-grain fixed inset-0 z-50 flex flex-col gap-6 bg-background p-6 outline-none md:p-10",
            "duration-200 ease-out-strong data-open:animate-in data-open:fade-in-0 data-open:zoom-in-[0.98] data-closed:animate-out data-closed:fade-out-0"
          )}
        >
          <div className="flex items-center justify-between gap-4">
            <DialogPrimitive.Title className="font-display text-3xl font-bold">
              {title}
            </DialogPrimitive.Title>
            {header}
            <DialogPrimitive.Close asChild>
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label="Sair do modo foco"
              >
                <XIcon />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            {footer}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/** Rodapé padrão do modo foco: estado, BPM e tocar. */
export function FocusFooter({
  status,
  bpm,
  active,
  onToggle,
  owner,
}: {
  status: ReactNode
  bpm: number
  active: boolean
  onToggle: () => void
  owner: TransportOwner
}) {
  return (
    <>
      <span
        aria-live="polite"
        className="font-display text-2xl font-bold text-muted-foreground"
      >
        {status}
      </span>
      <span className="font-display text-5xl font-extrabold tabular-nums">
        {bpm}{" "}
        <span className="font-sans text-base font-medium text-muted-foreground">
          BPM
        </span>
      </span>
      <PlayButton active={active} onToggle={onToggle} owner={owner} size="lg" />
    </>
  )
}

/** Anterior / próximo exercício (desabilitado nas pontas). */
export function PrevNextNav({
  prevHref,
  nextHref,
  label,
  nextLabel = "Próximo",
}: {
  prevHref?: string
  nextHref?: string
  label: string
  nextLabel?: string
}) {
  return (
    <nav aria-label={label} className="flex gap-2">
      <NavStep href={prevHref} hint="[">
        <ChevronLeftIcon data-icon="inline-start" />
        Anterior
      </NavStep>
      <NavStep href={nextHref} hint="]">
        {nextLabel}
        <ChevronRightIcon data-icon="inline-end" />
      </NavStep>
    </nav>
  )
}

function NavStep({
  href,
  hint,
  children,
}: {
  href?: string
  hint: string
  children: ReactNode
}) {
  if (!href)
    return (
      <Button variant="outline" disabled>
        {children}
      </Button>
    )
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="outline" asChild>
          <Link to={href}>{children}</Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        Atalho <Kbd>{hint}</Kbd>
      </TooltipContent>
    </Tooltip>
  )
}

/** "Dominei": marca o exercício como dominado (ou mostra que a meta foi alcançada). */
export function MasteryButton({
  id,
  done,
  title,
}: {
  id: string
  done: boolean
  title: string
}) {
  const mastered = usePractice((s) => Boolean(s.mastered[id]))
  const toggle = () => {
    const next = !mastered
    usePractice.getState().setMastered(id, next)
    toast(
      next ? `${title}: marcado como dominado` : `${title}: marcação removida`,
      {
        action: {
          label: "Desfazer",
          onClick: () => usePractice.getState().setMastered(id, !next),
        },
      }
    )
  }
  return (
    <Button
      variant={done ? "secondary" : "outline"}
      aria-pressed={mastered}
      onClick={toggle}
      className={cn(done && "text-in-tune")}
    >
      <CheckCircle2Icon data-icon="inline-start" />
      {done ? (mastered ? "Dominado" : "Meta alcançada") : "Dominei"}
    </Button>
  )
}

/** Atalhos de teclado da página. */
export function ShortcutsHint({ extra = false }: { extra?: boolean }) {
  const item = (keys: string[], text: string) => (
    <span className="flex items-center gap-1.5">
      {keys.map((k) => (
        <Kbd key={k}>{k}</Kbd>
      ))}
      {text}
    </span>
  )
  return (
    <section
      aria-label="Atalhos de teclado"
      className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground"
    >
      {item(["Espaço"], "tocar ou parar")}
      {item(["←", "→"], "1 BPM")}
      {item(["↓", "↑"], "5 BPM")}
      {item(["T"], "tap tempo")}
      {extra && item(["F"], "modo foco")}
      {extra && item(["[", "]"], "anterior e próximo")}
      {extra && item(["Esc"], "sair do foco")}
    </section>
  )
}
