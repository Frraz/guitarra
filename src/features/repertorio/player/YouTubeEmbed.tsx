import { useEffect, useRef, useState } from "react"
import { TriangleAlertIcon } from "lucide-react"

import { loadYouTubeApi, type YTPlayer } from "./youtube"

const ERRORS: Record<number, string> = {
  2: "Link do vídeo inválido.",
  5: "O vídeo não toca dentro de outros sites.",
  100: "Vídeo não encontrado (apagado ou privado).",
  101: "O dono do vídeo não permite tocar fora do YouTube.",
  150: "O dono do vídeo não permite tocar fora do YouTube.",
}

/** Player oficial do YouTube; avisa quando fica pronto e quando o usuário pausa nele. */
export function YouTubeEmbed({
  videoId,
  onPlayer,
  onPausedByUser,
}: {
  videoId: string
  onPlayer: (player: YTPlayer | null) => void
  onPausedByUser: () => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const callbacks = useRef({ onPlayer, onPausedByUser })
  useEffect(() => {
    callbacks.current = { onPlayer, onPausedByUser }
  })

  useEffect(() => {
    let player: YTPlayer | null = null
    let cancelled = false
    // novo vídeo: limpa o erro do anterior antes de montar o player
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError(null)
    const host = hostRef.current
    if (!host) return
    const mount = document.createElement("div")
    host.appendChild(mount)
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return
        player = new YT.Player(mount, {
          videoId,
          width: "100%",
          height: "100%",
          playerVars: { rel: 0, playsinline: 1, modestbranding: 1 },
          events: {
            onReady: (e) => !cancelled && callbacks.current.onPlayer(e.target),
            onError: (e) => setError(ERRORS[e.data] ?? "O YouTube não conseguiu tocar esse vídeo."),
            onStateChange: (e) => {
              if (e.data === 2) callbacks.current.onPausedByUser()
            },
          },
        })
      })
      .catch((e: Error) => setError(e.message))
    return () => {
      cancelled = true
      callbacks.current.onPlayer(null)
      try {
        player?.destroy()
      } catch {
        // já removido
      }
      host.replaceChildren()
    }
  }, [videoId])

  return (
    <div className="flex flex-col gap-2">
      <div ref={hostRef} className="aspect-video w-full overflow-hidden rounded-lg bg-black [&_iframe]:h-full [&_iframe]:w-full" />
      {error && (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  )
}
