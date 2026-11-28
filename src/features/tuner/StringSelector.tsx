import { CheckIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { parseNote, portugueseName, prettyName } from "@/lib/music/notes"

type Props = {
  strings: readonly string[]
  /** corda em foco (detectada no automático ou escolhida no manual) */
  activeIndex: number | null
  tuned: ReadonlySet<number>
  onSelect: (index: number) => void
}

/** Espessura visual de cada corda, da 6ª (mais grossa) à 1ª. */
const THICKNESS = [5, 4.2, 3.4, 2.6, 1.9, 1.4]

export function StringSelector({
  strings,
  activeIndex,
  tuned,
  onSelect,
}: Props) {
  return (
    <div
      role="group"
      aria-label="Cordas"
      className="grid grid-cols-3 gap-2 sm:grid-cols-6"
    >
      {strings.map((note, i) => {
        const { name, octave } = parseNote(note)
        const stringNumber = strings.length - i
        const active = activeIndex === i
        const done = tuned.has(i)
        return (
          <button
            key={`${note}-${i}`}
            type="button"
            onClick={() => onSelect(i)}
            aria-pressed={active}
            aria-label={`${stringNumber}ª corda, ${portugueseName(name)} ${octave}${done ? ", afinada" : ""}. Tocar nota de referência`}
            className={cn(
              "group relative flex flex-col items-center gap-1 rounded-xl border border-border/70 bg-surface-2 px-2 pt-3 pb-4 text-center outline-none",
              "transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out hover:border-primary/50 hover:bg-surface-3 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
              active &&
                "border-primary bg-primary/10 shadow-[0_10px_24px_-14px_var(--glow)]",
              done && !active && "border-in-tune/40"
            )}
          >
            <span className="text-xs font-medium text-muted-foreground">
              {stringNumber}ª corda
            </span>
            <span className="font-display text-4xl leading-none font-extrabold">
              {prettyName(name)}
              <sub className="ml-0.5 align-baseline text-base font-semibold text-muted-foreground">
                {octave}
              </sub>
            </span>
            <span className="text-sm text-muted-foreground">
              {portugueseName(name)}
            </span>
            <span
              aria-hidden
              className="mt-2 w-full rounded-full bg-linear-to-b from-[#e6e1d6] via-[#a9a397] to-[#6d685f]"
              style={{ height: THICKNESS[i] ?? 2 }}
            />
            {done && (
              <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-in-tune text-ink">
                <CheckIcon className="size-3.5" strokeWidth={3} aria-hidden />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
