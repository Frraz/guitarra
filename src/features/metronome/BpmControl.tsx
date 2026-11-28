import { useCallback, useRef, useState } from "react"
import { HandIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import { BPM_MAX, BPM_MIN, clampBpm } from "@/stores/settings"

import { registerTap, tempoMarking } from "./tap-tempo"

/** Tap tempo: devolve a função `tap` (para botão e atalho T) e um contador de toques. */
export function useTapTempo(onBpm: (bpm: number) => void) {
  const taps = useRef<number[]>([])
  const [count, setCount] = useState(0)
  const tap = useCallback(() => {
    const result = registerTap(taps.current, performance.now())
    taps.current = result.taps
    setCount(result.taps.length)
    if (result.bpm) onBpm(clampBpm(result.bpm))
  }, [onBpm])
  return { tap, count }
}

type Props = {
  bpm: number
  onChange: (bpm: number) => void
  onTap: () => void
  tapCount: number
  size?: "lg" | "md"
}

/** Andamento: número grande, ajustes ±1/±5, slider e tap tempo. */
export function BpmControl({ bpm, onChange, onTap, tapCount, size = "lg" }: Props) {
  const lg = size === "lg"
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="flex items-center gap-2 md:gap-4">
        <div className="flex gap-1">
          <Button variant="outline" size={lg ? "lg" : "default"} onClick={() => onChange(clampBpm(bpm - 5))} aria-label="Menos 5 BPM">
            −5
          </Button>
          <Button variant="outline" size={lg ? "lg" : "default"} onClick={() => onChange(clampBpm(bpm - 1))} aria-label="Menos 1 BPM">
            −1
          </Button>
        </div>
        <div className="flex flex-col items-center px-2">
          <output
            aria-label="Andamento em batidas por minuto"
            className={cn(
              "font-display leading-[0.85] font-extrabold tracking-tight tabular-nums",
              lg ? "text-[7.5rem] md:text-[9rem]" : "text-7xl"
            )}
          >
            {bpm}
          </output>
          <span className={cn("font-medium text-muted-foreground", lg ? "text-lg" : "text-sm")}>
            BPM, <em className="font-semibold">{tempoMarking(bpm)}</em>
          </span>
        </div>
        <div className="flex gap-1">
          <Button variant="outline" size={lg ? "lg" : "default"} onClick={() => onChange(clampBpm(bpm + 1))} aria-label="Mais 1 BPM">
            +1
          </Button>
          <Button variant="outline" size={lg ? "lg" : "default"} onClick={() => onChange(clampBpm(bpm + 5))} aria-label="Mais 5 BPM">
            +5
          </Button>
        </div>
      </div>

      <div className="flex w-full max-w-xl items-center gap-4">
        <span className="w-8 text-right text-xs text-muted-foreground tabular-nums">{BPM_MIN}</span>
        <Slider
          aria-label="Andamento"
          min={BPM_MIN}
          max={BPM_MAX}
          step={1}
          value={[bpm]}
          onValueChange={([v]) => onChange(v)}
          className="flex-1"
        />
        <span className="w-8 text-xs text-muted-foreground tabular-nums">{BPM_MAX}</span>
        <Button variant="secondary" onClick={onTap} className="min-w-24" aria-label="Tap tempo: toque no ritmo">
          <HandIcon data-icon="inline-start" />
          Tap{tapCount > 1 ? ` ×${tapCount}` : ""}
        </Button>
      </div>
    </div>
  )
}
