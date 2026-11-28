import { useId } from "react"
import { MinusIcon, PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

type Props = {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  suffix?: string
  /** rótulo acima (padrão) ou escondido (só para leitores de tela) */
  hideLabel?: boolean
  className?: string
}

/** Valor numérico com botões − / +. */
export function Stepper({ label, value, onChange, min, max, step = 1, suffix, hideLabel, className }: Props) {
  const id = useId()
  const clamp = (v: number) => Math.min(max, Math.max(min, v))
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label id={id} className={cn(hideLabel && "sr-only")}>
        {label}
      </Label>
      <div role="group" aria-labelledby={id} className="flex h-10 items-center gap-1">
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={`Diminuir ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(clamp(value - step))}
        >
          <MinusIcon />
        </Button>
        <output aria-live="polite" className="min-w-16 text-center font-display text-2xl font-bold tabular-nums">
          {value}
          {suffix && <span className="ml-1 font-sans text-sm font-medium text-muted-foreground">{suffix}</span>}
        </output>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={`Aumentar ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(clamp(value + step))}
        >
          <PlusIcon />
        </Button>
      </div>
    </div>
  )
}
