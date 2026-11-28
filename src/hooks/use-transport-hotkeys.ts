import { useEffect, useRef } from "react"

type Handlers = {
  onToggle?: () => void
  onBpmDelta?: (delta: number) => void
  onTap?: () => void
  onEscape?: () => void
  /** F: modo foco */
  onFocusMode?: () => void
  /** [ e ]: exercício anterior / próximo */
  onPrev?: () => void
  onNext?: () => void
}

/**
 * Quem fica com as teclas quando o foco está num controle:
 * - "all": campos de texto, listas e menus (nenhum atalho);
 * - "arrows": grupos de opções, abas e sliders usam as setas para navegar,
 *   mas Espaço, T, F, [ e ] continuam valendo;
 * - "none": o atalho vale normalmente.
 */
export function keyOwnership(
  target: EventTarget | Closest | null
): "all" | "arrows" | "none" {
  if (!target || typeof (target as Closest).closest !== "function")
    return "none"
  const el = target as Closest
  if (el.closest(OWNS_ALL)) return "all"
  if (el.closest(OWNS_ARROWS)) return "arrows"
  return "none"
}

type Closest = { closest(selector: string): unknown }

const OWNS_ALL =
  "input, textarea, select, [contenteditable='true'], [role='combobox'], [role='listbox'], [role='option'], [role='menu'], [role='menuitem'], [role='menuitemradio']"
const OWNS_ARROWS = "[role='radio'], [role='slider'], [role='tab']"

/**
 * Atalhos do transporte: Espaço toca/para, ←/→ ±1 BPM, ↑/↓ ±5 BPM, T = tap,
 * F = modo foco, [ / ] = anterior / próximo.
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
      const owner = keyOwnership(event.target)
      if (owner === "all") return
      const h = ref.current
      const arrow = (delta: number) => {
        if (!h.onBpmDelta || owner === "arrows") return
        event.preventDefault()
        h.onBpmDelta(delta)
      }
      switch (event.key) {
        case " ":
          if (!h.onToggle) return
          event.preventDefault()
          if (event.repeat) return
          // evita que o Espaço também "clique" no último botão focado
          if (
            event.target instanceof HTMLElement &&
            event.target.closest("button, a, [role='radio'], [role='tab']")
          ) {
            event.target.blur()
          }
          h.onToggle()
          break
        case "ArrowRight":
          arrow(1)
          break
        case "ArrowLeft":
          arrow(-1)
          break
        case "ArrowUp":
          arrow(5)
          break
        case "ArrowDown":
          arrow(-5)
          break
        case "t":
        case "T":
          if (!h.onTap || event.repeat) return
          h.onTap()
          break
        case "f":
        case "F":
          if (!h.onFocusMode || event.repeat) return
          event.preventDefault()
          h.onFocusMode()
          break
        case "[":
          if (!h.onPrev || event.repeat) return
          h.onPrev()
          break
        case "]":
          if (!h.onNext || event.repeat) return
          h.onNext()
          break
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])
}
