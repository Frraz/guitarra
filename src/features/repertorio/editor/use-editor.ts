/**
 * Estado do editor: a música, o cursor, a seleção de compassos, desfazer e
 * refazer, e o salvamento automático (1 s depois da última mudança).
 */
import { useCallback, useEffect, useRef, useState } from "react"

import { saveSong } from "../api"
import type { Song } from "../model"
import type { Selection } from "../view/TabSheet"

const HISTORY = 300

export type SaveState = "salvo" | "pendente" | "salvando" | "erro"

export function useEditor(initial: Song) {
  const [song, setSongState] = useState(initial)
  const [sel, setSel] = useState<Selection>({ m: 0, i: 0, s: 5 })
  const [range, setRange] = useState<{ from: number; to: number } | null>(null)
  const [save, setSave] = useState<SaveState>("salvo")
  const [saveError, setSaveError] = useState<string | null>(null)
  const past = useRef<Song[]>([])
  const future = useRef<Song[]>([])
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latest = useRef(song)
  const dirty = useRef(false)
  const [history, setHistory] = useState({ undo: 0, redo: 0 })
  const syncHistory = useCallback(() => setHistory({ undo: past.current.length, redo: future.current.length }), [])

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = false
    setSave("salvando")
    try {
      const saved = await saveSong(latest.current)
      // não sobrescreve mudanças feitas durante o envio
      if (!dirty.current) setSave("salvo")
      latest.current = { ...latest.current, updatedAt: saved.updatedAt }
      setSaveError(null)
    } catch (e) {
      dirty.current = true
      setSave("erro")
      setSaveError((e as Error).message)
    }
  }, [])

  const schedule = useCallback(() => {
    dirty.current = true
    setSave("pendente")
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush(), 1000)
  }, [flush])

  /** Aplica uma mudança (entra no histórico). */
  const apply = useCallback(
    (next: Song | ((s: Song) => Song)) => {
      const prev = latest.current
      const value = typeof next === "function" ? next(prev) : next
      if (value === prev) return
      past.current.push(prev)
      if (past.current.length > HISTORY) past.current.shift()
      future.current = []
      latest.current = value
      setSongState(value)
      syncHistory()
      schedule()
    },
    [schedule, syncHistory]
  )

  const clampSel = useCallback((s: Song, target: Selection): Selection => {
    const m = Math.max(0, Math.min(s.measures.length - 1, target.m))
    const i = Math.max(0, Math.min(s.measures[m].beats.length - 1, target.i))
    return { m, i, s: Math.max(0, Math.min(5, target.s)) }
  }, [])

  const undo = useCallback(() => {
    const prev = past.current.pop()
    if (!prev) return
    future.current.push(latest.current)
    latest.current = prev
    setSongState(prev)
    setSel((s) => clampSel(prev, s))
    syncHistory()
    schedule()
  }, [schedule, clampSel, syncHistory])

  const redo = useCallback(() => {
    const next = future.current.pop()
    if (!next) return
    past.current.push(latest.current)
    latest.current = next
    setSongState(next)
    setSel((s) => clampSel(next, s))
    syncHistory()
    schedule()
  }, [schedule, clampSel, syncHistory])

  // salva ao sair da tela e avisa se fechar a aba com algo pendente
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault()
    }
    window.addEventListener("beforeunload", beforeUnload)
    return () => {
      window.removeEventListener("beforeunload", beforeUnload)
      void flush()
    }
  }, [flush])

  return {
    song,
    apply,
    sel,
    setSel: useCallback((next: Selection) => setSel(clampSel(latest.current, next)), [clampSel]),
    range,
    setRange,
    undo,
    redo,
    canUndo: history.undo > 0,
    canRedo: history.redo > 0,
    save,
    saveError,
    flush,
  }
}
