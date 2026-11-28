import { useId, type ReactNode } from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

/**
 * Container das páginas. Três larguras:
 * - reading: texto e formulários (~72rem);
 * - wide: listas e grades, usa a tela inteira em monitores grandes;
 * - studio: players, com palco e console lado a lado.
 */
const pageVariants = cva(
  "mx-auto flex w-full min-w-0 flex-col px-4 sm:px-6 md:px-10 2xl:px-14",
  {
    variants: {
      width: {
        reading: "max-w-[72rem]",
        wide: "max-w-[124rem]",
        studio: "max-w-[140rem]",
      },
      density: {
        normal: "gap-10 py-8 md:py-12",
        tight: "gap-6 py-6 md:py-8",
      },
    },
    defaultVariants: { width: "wide", density: "normal" },
  }
)

export function Page({
  className,
  width,
  density,
  children,
  ...rest
}: VariantProps<typeof pageVariants> & {
  className?: string
  children: ReactNode
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn(pageVariants({ width, density }), className)} {...rest}>
      {children}
    </div>
  )
}

/** Cabeçalho padrão das páginas. */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <header
      className={cn(
        "flex flex-wrap items-end justify-between gap-x-10 gap-y-5",
        className
      )}
    >
      <div className="min-w-0">
        <h1 className="font-display text-5xl leading-[0.95] font-extrabold tracking-tight md:text-6xl">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-[60ch] text-base text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-end gap-3">{actions}</div>
      )}
    </header>
  )
}

/**
 * Superfícies em três níveis de madeira. Raio diminui com a hierarquia:
 * painel (2xl) > cartão (xl) > controle (lg).
 */
export const panelVariants = cva("rounded-2xl border", {
  variants: {
    tone: {
      /** painel comum, sobre o fundo */
      base: "border-border/70 bg-surface-2/70 shadow-panel",
      /** o que importa agora (palco, treino do dia) */
      raised: "border-border bg-surface-3/80 shadow-lift",
      /** trilho mais escuro: ajustes, dados de apoio */
      sunken: "border-border/60 bg-rail/70",
      plain: "border-transparent",
    },
    pad: {
      none: "",
      sm: "p-4",
      md: "p-5 md:p-6",
      lg: "p-5 md:p-8",
    },
  },
  defaultVariants: { tone: "base", pad: "md" },
})

export function Panel({
  as: Tag = "section",
  tone,
  pad,
  className,
  children,
  ...rest
}: VariantProps<typeof panelVariants> & {
  as?: "section" | "div" | "aside" | "article"
  className?: string
  children: ReactNode
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag className={cn(panelVariants({ tone, pad }), className)} {...rest}>
      {children}
    </Tag>
  )
}

/** Título de seção com descrição e ações opcionais. */
export function SectionHeader({
  id,
  title,
  description,
  actions,
  size = "md",
  className,
}: {
  id?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  /** lg = seção principal da página; md = bloco; sm = dentro de um painel */
  size?: "sm" | "md" | "lg"
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-x-6 gap-y-3",
        className
      )}
    >
      <div className="min-w-0">
        <h2
          id={id}
          className={cn(
            "font-display leading-none font-extrabold tracking-tight",
            size === "lg" && "text-4xl md:text-[2.75rem]",
            size === "md" && "text-3xl",
            size === "sm" && "text-2xl font-bold"
          )}
        >
          {title}
        </h2>
        {description && (
          <p className="mt-2 max-w-[62ch] text-sm text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  )
}

/** Rótulo + controle + dica curta. O rótulo nomeia o grupo via aria-labelledby. */
export function Field({
  label,
  hint,
  children,
  className,
  htmlFor,
}: {
  label: ReactNode
  hint?: ReactNode
  /** recebe o id do rótulo para `aria-labelledby` */
  children: (labelId: string) => ReactNode
  className?: string
  /** quando o controle é um input/select com id próprio */
  htmlFor?: string
}) {
  const labelId = useId()
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label
        id={labelId}
        htmlFor={htmlFor}
        className="text-sm text-foreground/90"
      >
        {label}
      </Label>
      {children(labelId)}
      {hint && (
        <p className="max-w-[40ch] text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}

/** Barra de progresso fina (trilhas, metas de BPM). */
export function Meter({
  value,
  max = 1,
  min = 0,
  label,
  tone = "primary",
  size = "sm",
  className,
}: {
  value: number
  max?: number
  min?: number
  /** nome acessível; sem ele a barra é decorativa */
  label?: string
  tone?: "primary" | "ok"
  size?: "xs" | "sm" | "md"
  className?: string
}) {
  const ratio = Math.min(
    1,
    Math.max(0, (value - min) / Math.max(1e-9, max - min))
  )
  return (
    <div
      role={label ? "progressbar" : undefined}
      aria-label={label}
      aria-valuemin={label ? min : undefined}
      aria-valuemax={label ? max : undefined}
      aria-valuenow={label ? value : undefined}
      aria-hidden={label ? undefined : true}
      className={cn(
        "overflow-hidden rounded-full bg-muted",
        size === "xs" && "h-1",
        size === "sm" && "h-1.5",
        size === "md" && "h-2",
        className
      )}
    >
      <div
        className={cn(
          "h-full origin-left rounded-full transition-transform duration-500 ease-out-strong",
          tone === "ok" ? "bg-in-tune" : "bg-primary"
        )}
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
  )
}

/** Etiqueta discreta com uma característica (compasso, tom, drive). */
export function Chip({
  children,
  tone = "default",
  className,
}: {
  children: ReactNode
  tone?: "default" | "accent"
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm",
        tone === "default" &&
          "border-border bg-surface-2/80 text-foreground/90",
        tone === "accent" &&
          "border-primary/50 bg-primary/10 font-semibold text-primary",
        className
      )}
    >
      {children}
    </span>
  )
}

/** Lista vazia que ensina o próximo passo. */
export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string
  children: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-4 rounded-2xl border border-dashed border-border bg-rail/40 p-8",
        className
      )}
    >
      <h2 className="font-display text-3xl font-bold">{title}</h2>
      <div className="max-w-[60ch] text-muted-foreground">{children}</div>
      {action}
    </div>
  )
}
