/**
 * Conta o tempo de prática: enquanto o metrônomo ou uma progressão toca,
 * soma os segundos no dia de hoje (salvo a cada 10 s e ao parar).
 */
import { usePractice } from "@/stores/practice"

import { useTransport } from "./transport"

const FLUSH_MS = 10_000

let startedAt: number | null = null
let timer: ReturnType<typeof setInterval> | null = null

function flush() {
  if (startedAt === null) return
  const now = performance.now()
  const seconds = Math.round((now - startedAt) / 1000)
  if (seconds > 0) {
    usePractice.getState().addSeconds(seconds)
    startedAt += seconds * 1000
  }
}

export function startPracticeTracker() {
  return useTransport.subscribe((state, prev) => {
    if (state.playing === prev.playing) return
    if (state.playing) {
      startedAt = performance.now()
      timer = setInterval(flush, FLUSH_MS)
    } else {
      flush()
      startedAt = null
      if (timer) clearInterval(timer)
      timer = null
    }
  })
}
