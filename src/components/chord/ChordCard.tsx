import { Volume2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { playStrum } from "@/lib/audio/pluck"
import { prettySymbol } from "@/features/chords/catalog"
import { chordFrequencies, type Chord } from "@/features/chords/chords"
import { useSettings } from "@/stores/settings"

import { ChordDiagram } from "./ChordDiagram"

type Props = {
  chord: Chord
  size?: "sm" | "md" | "lg" | "xl"
  /** mostra o nome por extenso ("Dó maior", "Power chord de Mi") */
  showName?: boolean
  /** mostra onde o acorde fica no braço ("Raiz na 6ª corda, casa 3") */
  showPosition?: boolean
  /** botão "Ouvir" */
  playable?: boolean
  highlight?: boolean
  dimmed?: boolean
  className?: string
}

const SIZE = {
  sm: { box: "w-24 p-2", symbol: "text-2xl" },
  md: { box: "w-40 p-3", symbol: "text-4xl" },
  lg: { box: "w-60 p-4", symbol: "text-6xl" },
  xl: { box: "w-full max-w-sm p-5", symbol: "text-7xl" },
} as const

/** Cartão "papel de cifra" com símbolo, nome em português, desenho e, opcionalmente, botão de ouvir. */
export function ChordCard({
  chord,
  size = "md",
  showName = true,
  showPosition = false,
  playable = false,
  highlight = false,
  dimmed = false,
  className,
}: Props) {
  const a4 = useSettings((s) => s.a4)
  const s = SIZE[size]

  return (
    <figure
      className={cn(
        "flex flex-col items-center gap-1 rounded-xl bg-paper text-ink shadow-paper transition-[box-shadow,opacity,filter] duration-200",
        s.box,
        highlight && "glow-amber",
        dimmed && "opacity-60 saturate-50",
        className
      )}
    >
      <figcaption className="flex flex-col items-center text-center leading-none">
        <span
          className={cn("font-display font-extrabold tracking-tight", s.symbol)}
        >
          {prettySymbol(chord.symbol)}
        </span>
        {showName && size !== "sm" && (
          <span className="mt-1 text-sm font-medium text-ink/70">
            {chord.name}
          </span>
        )}
        {showPosition && size !== "sm" && chord.position && (
          <span className="mt-1 text-xs text-ink/55">{chord.position}</span>
        )}
        {chord.hint && size !== "sm" && (
          <span className="mt-1 rounded-full bg-ink/8 px-2 py-0.5 text-xs font-semibold text-ink/70">
            {chord.hint}
          </span>
        )}
      </figcaption>
      <ChordDiagram chord={chord} />
      {playable && (
        <Button
          variant="ghost"
          size="sm"
          className="mt-0.5 text-ink/80 hover:bg-ink/10 hover:text-ink"
          onClick={() =>
            void playStrum(chordFrequencies(chord, a4), {
              distorted: chord.quality === "power",
            })
          }
          aria-label={`Ouvir o acorde ${prettySymbol(chord.symbol)}`}
        >
          <Volume2Icon data-icon="inline-start" />
          Ouvir
        </Button>
      )}
    </figure>
  )
}
