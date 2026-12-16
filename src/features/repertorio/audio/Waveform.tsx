import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

import { formatTime } from "./load"

/**
 * Forma de onda da gravação: o trecho já tocado fica âmbar, o loop aparece
 * como faixa clara, os pontos de sincronia como marcas de latão com o número
 * do compasso. Clicar leva a música para aquele ponto.
 */
export function Waveform({
  peaks,
  duration,
  getTime,
  loop,
  markers = [],
  onSeek,
  className,
}: {
  peaks: Float32Array
  duration: number
  /** segundos da gravação agora (lido a cada quadro) */
  getTime: () => number
  loop?: [number, number] | null
  markers?: { t: number; label: string }[]
  onSeek: (t: number) => void
  className?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const height = 72

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // desenha as barras (e redesenha o "já tocado" a cada quadro, barato)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || width === 0) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    const ctx = canvas.getContext("2d")!
    const styles = getComputedStyle(canvas)
    const played = styles.getPropertyValue("--primary").trim() || "#f4a62a"
    const rest = styles.getPropertyValue("--muted-foreground").trim() || "#b9a995"
    const bar = 2 * dpr
    const gap = 1 * dpr
    const count = Math.floor(canvas.width / (bar + gap))
    let raf = 0
    let lastX = -1
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const t = getTime()
      const headX = duration > 0 ? (t / duration) * width : 0
      if (headRef.current) headRef.current.style.transform = `translateX(${headX}px)`
      const x = Math.round(headX * dpr)
      if (x === lastX) return
      lastX = x
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const mid = canvas.height / 2
      for (let k = 0; k < count; k++) {
        const px = k * (bar + gap)
        const p = peaks[Math.min(peaks.length - 1, Math.floor((k / count) * peaks.length))]
        const h = Math.max(1.5 * dpr, p * (canvas.height - 8 * dpr))
        ctx.fillStyle = px < x ? played : rest
        ctx.globalAlpha = px < x ? 0.95 : 0.42
        ctx.fillRect(px, mid - h / 2, bar, h)
      }
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [peaks, width, duration, getTime])

  const seekAt = (clientX: number) => {
    const rect = wrapRef.current!.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    onSeek(ratio * duration)
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div
        ref={wrapRef}
        role="slider"
        tabIndex={0}
        aria-label="Posição na gravação"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(getTime())}
        aria-valuetext={formatTime(getTime())}
        onPointerDown={(e) => seekAt(e.clientX)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") onSeek(Math.min(duration, getTime() + 5))
          else if (e.key === "ArrowLeft") onSeek(Math.max(0, getTime() - 5))
          else return
          e.preventDefault()
          e.stopPropagation()
        }}
        className="relative cursor-pointer overflow-hidden rounded-lg bg-rail/80 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        style={{ height }}
      >
        {loop && duration > 0 && (
          <div
            aria-hidden
            className="absolute inset-y-0 bg-primary/16 shadow-[inset_1px_0_0_var(--primary),inset_-1px_0_0_var(--primary)]"
            style={{ left: `${(loop[0] / duration) * 100}%`, width: `${((loop[1] - loop[0]) / duration) * 100}%` }}
          />
        )}
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        {markers.map((m) => (
          <div
            key={`${m.label}-${m.t}`}
            aria-hidden
            className="absolute top-0 bottom-0 w-px bg-brass/70"
            style={{ left: `${(m.t / Math.max(0.001, duration)) * 100}%` }}
          >
            <span className="absolute top-0.5 left-1 text-[0.65rem] font-semibold text-brass tabular-nums">{m.label}</span>
          </div>
        ))}
        <div ref={headRef} aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-foreground shadow-[0_0_8px_var(--glow)]" />
      </div>
    </div>
  )
}
