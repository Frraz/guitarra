/// <reference lib="webworker" />
/**
 * Relógio do metrônomo. Timers de Web Worker não são estrangulados quando a aba
 * fica em segundo plano, então o agendamento de áudio continua pontual.
 */
let timer: ReturnType<typeof setInterval> | undefined

self.onmessage = (event: MessageEvent<{ type: "start" | "stop"; interval?: number }>) => {
  if (event.data.type === "start") {
    clearInterval(timer)
    timer = setInterval(() => self.postMessage("tick"), event.data.interval ?? 25)
  } else {
    clearInterval(timer)
    timer = undefined
  }
}
