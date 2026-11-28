import { useEffect, useRef } from "react"

type Handlers = {
  onToggle?: () => void
  onBpmDelta?: (delta: number) => void
  onTap?: () => void
  onEscape?: () => void
}

/** Campos onde as teclas pertencem ao próprio controle. */
function ownsKeys(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(
    target.closest(
      "input, textarea, select, [contenteditable='true'], [role='slider'], [role='combobox'], [role='listbox'], [role='option'], [role='radio'], [role='menu']"
    )
  )
}

/**
 * Atalhos do transporte: Espaço toca/para, ←/→ ±1 BPM, ↑/↓ ±5 BPM, T = tap.
 */
export function useTransportHotkeys(handlers: Handlers) {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === "Escape") {
        ref.current.onEscape?.()
        return
      }
      if (ownsKeys(event.target)) return
      const h = ref.current
      switch (event.key) {
        case " ":
          if (!h.onToggle) return
          event.preventDefault()
          if (event.repeat) return
          // evita que o Espaço também "clique" no último botão focado
          if (event.target instanceof HTMLElement && event.target.closest("button, a")) {
            event.target.blur()
          }
          h.onToggle()
          break
        case "ArrowRight":
          if (!h.onBpmDelta) return
          event.preventDefault()
          h.onBpmDelta(1)
          break
        case "ArrowLeft":
          if (!h.onBpmDelta) return
          event.preventDefault()
          h.onBpmDelta(-1)
          break
        case "ArrowUp":
          if (!h.onBpmDelta) return
          event.preventDefault()
          h.onBpmDelta(5)
          break
        case "ArrowDown":
          if (!h.onBpmDelta) return
          event.preventDefault()
          h.onBpmDelta(-5)
          break
        case "t":
        case "T":
          if (!h.onTap || event.repeat) return
          h.onTap()
          break
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])
}
