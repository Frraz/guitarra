/**
 * Player oficial do YouTube (IFrame API) para tocar a versão da música que
 * está no YouTube. Só o embed oficial: nada é baixado.
 */

/** O pedaço da API do YouTube que o app usa. */
export type YTPlayer = {
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  getDuration(): number
  getPlayerState(): number
  setPlaybackRate(rate: number): void
  getAvailablePlaybackRates(): number[]
  setVolume(volume: number): void
  mute(): void
  unMute(): void
  destroy(): void
}

type YTNamespace = {
  Player: new (
    el: HTMLElement,
    options: {
      videoId: string
      width?: string | number
      height?: string | number
      playerVars?: Record<string, string | number>
      events?: {
        onReady?: (e: { target: YTPlayer }) => void
        onError?: (e: { data: number }) => void
        onStateChange?: (e: { data: number }) => void
      }
    }
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

export const YT_PLAYING = 1
export const YT_BUFFERING = 3

let apiPromise: Promise<YTNamespace> | null = null

export function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (apiPromise) return apiPromise
  apiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      if (window.YT) resolve(window.YT)
    }
    const script = document.createElement("script")
    script.src = "https://www.youtube.com/iframe_api"
    script.async = true
    script.onerror = () => {
      apiPromise = null
      reject(new Error("Não foi possível carregar o YouTube. Confira a internet."))
    }
    document.head.appendChild(script)
  })
  return apiPromise
}

/** Extrai o id do vídeo de um link do YouTube (watch, youtu.be, shorts, embed, music) ou do próprio id. */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim()
  if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text
  let url: URL
  try {
    url = new URL(text.startsWith("http") ? text : `https://${text}`)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\.|^m\.|^music\./, "")
  let id: string | null = null
  if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0]
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") id = url.searchParams.get("v")
    else {
      const match = /^\/(?:shorts|embed|live|v)\/([^/?#]+)/.exec(url.pathname)
      id = match?.[1] ?? null
    }
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
}

/** Velocidade mais próxima entre as que o YouTube aceita. */
export function nearestRate(rate: number, available: number[]): number {
  const list = available.length ? available : [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
  return list.reduce((best, r) => (Math.abs(r - rate) < Math.abs(best - rate) ? r : best), list[0])
}
