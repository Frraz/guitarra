import { cn } from "@/lib/utils"

import type { BeatLevel, TickEvent } from "./engine"

/**
 * Lâmpadas dos tempos do compasso. O tempo atual acende;
 * tempos acentuados são maiores e acendem em âmbar.
 */
export function BeatLights({
  beatsPerBar,
  accents,
  accentEnabled,
  tick,
  size = "lg",
}: {
  beatsPerBar: number
  accents: BeatLevel[]
  accentEnabled: boolean
  tick: TickEvent | null
  size?: "md" | "lg"
}) {
  const current = tick ? tick.beat : -1
  const countIn = tick?.isCountIn ?? false

  return (
    <div
      className="flex items-center justify-center gap-3 md:gap-4"
      aria-hidden
    >
      {Array.from({ length: beatsPerBar }, (_, i) => {
        const level = accentEnabled ? (accents[i] ?? 0) : 0
        const on = i === current
        const big =
          size === "lg"
            ? level === 2
              ? "size-9"
              : level === 1
                ? "size-7"
                : "size-6"
            : level === 2
              ? "size-6"
              : "size-4.5"
        return (
          <span
            key={i}
            className={cn(
              "rounded-full border-2 border-black/45 bg-surface-1 shadow-[inset_0_1px_3px_rgb(0_0_0/0.6)] transition-[background-color,box-shadow] duration-75",
              big,
              on &&
                countIn &&
                "bg-muted-foreground shadow-[0_0_14px_2px_rgb(185_169_149/0.5)]",
              on &&
                !countIn &&
                level === 2 &&
                "bg-primary shadow-[0_0_22px_5px_color-mix(in_oklab,var(--primary)_70%,transparent)]",
              on &&
                !countIn &&
                level !== 2 &&
                "bg-foreground shadow-[0_0_16px_3px_rgb(242_234_219/0.45)]"
            )}
          />
        )
      })}
    </div>
  )
}
