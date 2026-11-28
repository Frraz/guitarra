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
}

/** Ajuste por arrasto vertical (1 BPM a cada 6 px) e pela roda do mouse. */
function useDragBpm(bpm: number, onChange: (bpm: number) => void) {
  const start = useRef<{ y: number; bpm: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  return {
    dragging,
    handlers: {
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        start.current = { y: e.clientY, bpm }
        setDragging(true)
      },
      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        if (!start.current) return
        const next = clampBpm(
          start.current.bpm + Math.round((start.current.y - e.clientY) / 6)
        )
        if (next !== bpm) onChange(next)
      },
      onPointerUp: () => {
        start.current = null
        setDragging(false)
      },
      onPointerCancel: () => {
        start.current = null
        setDragging(false)
      },
      onWheel: (e: React.WheelEvent<HTMLElement>) => {
        if (e.deltaY === 0) return
        onChange(clampBpm(bpm + (e.deltaY < 0 ? 1 : -1)))
      },
    },
  }
}

/** Andamento: número grande (arrastável), ajustes ±1/±5, slider e tap tempo. */
export function BpmControl({ bpm, onChange, onTap, tapCount }: Props) {
  const drag = useDragBpm(bpm, onChange)
  const step = (delta: number, label: string) => (
    <Button
      variant="outline"
      size="lg"
      className="min-w-12 tabular-nums"
      onClick={() => onChange(clampBpm(bpm + delta))}
      aria-label={label}
    >
      {delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`}
    </Button>
  )
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div className="flex items-center gap-2 md:gap-5">
        <div className="flex flex-col gap-1.5 sm:flex-row">
          {step(-5, "Menos 5 BPM")}
          {step(-1, "Menos 1 BPM")}
        </div>
        <div className="flex flex-col items-center px-1">
          <output
            aria-label="Andamento em batidas por minuto"
            title="Arraste para cima ou para baixo, ou use a roda do mouse"
            {...drag.handlers}
            className={cn(
              "cursor-ns-resize touch-none font-display text-[7rem] leading-[0.85] font-extrabold tracking-tight tabular-nums select-none sm:text-[9rem] 2xl:text-[11rem]",
              drag.dragging && "text-primary"
            )}
          >
            {bpm}
          </output>
          <span className="mt-1 text-lg font-medium text-muted-foreground">
            BPM, <em className="font-semibold">{tempoMarking(bpm)}</em>
          </span>
        </div>
        <div className="flex flex-col gap-1.5 sm:flex-row">
          {step(1, "Mais 1 BPM")}
          {step(5, "Mais 5 BPM")}
        </div>
      </div>

      <div className="flex w-full max-w-xl items-center gap-4">
        <span className="w-8 text-right text-xs text-muted-foreground tabular-nums">
          {BPM_MIN}
        </span>
        <Slider
          aria-label="Andamento"
          min={BPM_MIN}
          max={BPM_MAX}
          step={1}
          value={[bpm]}
          onValueChange={([v]) => onChange(v)}
          className="flex-1"
        />
        <span className="w-8 text-xs text-muted-foreground tabular-nums">
          {BPM_MAX}
        </span>
        <Button
          variant="secondary"
          onClick={onTap}
          className="min-w-24"
          aria-label="Tap tempo: toque no ritmo"
        >
          <HandIcon data-icon="inline-start" />
          Tap{tapCount > 1 ? ` ×${tapCount}` : ""}
        </Button>
      </div>
    </div>
  )
}
