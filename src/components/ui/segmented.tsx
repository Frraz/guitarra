import { useId, type ReactNode } from "react"
import { motion } from "motion/react"
import {
  Tabs as TabsPrimitive,
  ToggleGroup as ToggleGroupPrimitive,
} from "radix-ui"

import { cn } from "@/lib/utils"

/** Mola sem quique: o indicador desliza e assenta (≈250 ms). */
export const SLIDE = { type: "spring", duration: 0.28, bounce: 0 } as const

export type SegmentOption = {
  value: string
  label: ReactNode
  /** dica ao passar o mouse (title) */
  title?: string
  /** nome acessível quando o rótulo visível é abreviado */
  ariaLabel?: string
  disabled?: boolean
}

/**
 * Escolha única entre poucas opções (rádio). O realce âmbar desliza da opção
 * anterior para a nova, mostrando o que mudou.
 */
export function Segmented({
  value,
  onValueChange,
  options,
  size = "md",
  className,
  itemClassName,
  ...aria
}: {
  value: string
  onValueChange: (value: string) => void
  options: SegmentOption[]
  size?: "sm" | "md" | "lg"
  className?: string
  itemClassName?: string
  "aria-label"?: string
  "aria-labelledby"?: string
}) {
  const indicator = useId()
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onValueChange(v)}
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-xl border border-border/70 bg-rail/70 p-1",
        className
      )}
      {...aria}
    >
      {options.map((o) => {
        const on = o.value === value
        return (
          <ToggleGroupPrimitive.Item
            key={o.value}
            value={o.value}
            title={o.title}
            aria-label={o.ariaLabel}
            disabled={o.disabled}
            className={cn(
              "relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap text-muted-foreground transition-colors duration-150 outline-none select-none",
              "hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45 data-[state=on]:text-primary",
              size === "sm" && "h-8 px-2.5 text-[0.85rem]",
              size === "md" && "h-9 px-3 text-sm",
              size === "lg" && "h-11 px-4 text-base",
              itemClassName
            )}
          >
            {on && (
              <motion.span
                layoutId={indicator}
                transition={SLIDE}
                aria-hidden
                className="absolute inset-0 rounded-lg bg-primary/14 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_55%,transparent)]"
              />
            )}
            <span className="relative">{o.label}</span>
          </ToggleGroupPrimitive.Item>
        )
      })}
    </ToggleGroupPrimitive.Root>
  )
}

export type TabItem = { value: string; label: ReactNode }

/**
 * Abas em linha com o traço âmbar deslizando. Use com `<Tabs>` do Radix
 * (TabsContent) para os painéis.
 */
export function LineTabs({
  value,
  items,
  className,
  "aria-label": ariaLabel,
}: {
  value: string
  items: TabItem[]
  className?: string
  "aria-label"?: string
}) {
  const indicator = useId()
  return (
    <TabsPrimitive.List
      aria-label={ariaLabel}
      className={cn(
        "relative flex max-w-full flex-wrap items-end gap-x-1 border-b border-border/70",
        className
      )}
    >
      {items.map((t) => (
        <TabsPrimitive.Trigger
          key={t.value}
          value={t.value}
          className={cn(
            "relative -mb-px inline-flex h-11 items-center gap-1.5 rounded-t-lg px-3.5 text-base font-medium whitespace-nowrap text-muted-foreground transition-colors duration-150 outline-none",
            "hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=active]:text-foreground"
          )}
        >
          {t.label}
          {t.value === value && (
            <motion.span
              layoutId={indicator}
              transition={SLIDE}
              aria-hidden
              className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary"
            />
          )}
        </TabsPrimitive.Trigger>
      ))}
    </TabsPrimitive.List>
  )
}
