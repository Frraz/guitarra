import { useEffect } from "react"
import { Link } from "react-router"
import { ListMusicIcon, PlayIcon } from "lucide-react"

import { Panel } from "@/components/layout/Page"
import { Button } from "@/components/ui/button"

import { loadRepertorio, useRepertorio } from "./api"
import { useRepPrefs } from "./prefs"

/** Última música tocada no Repertório (some se nunca tocou nenhuma). */
export function RecentSongCard() {
  const songs = useRepPrefs((s) => s.songs)
  const items = useRepertorio((s) => s.items)
  const lastId = Object.entries(songs)
    .filter(([, p]) => p.lastPlayed)
    .sort(([, a], [, b]) => (b.lastPlayed ?? "").localeCompare(a.lastPlayed ?? ""))[0]?.[0]

  useEffect(() => {
    if (lastId) void loadRepertorio()
  }, [lastId])

  const song = items.find((i) => i.id === lastId)
  if (!song) return null
  return (
    <Panel aria-labelledby="musica-recente-title" className="flex flex-col gap-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-primary">Repertório</p>
        <h2 id="musica-recente-title" className="mt-1 truncate font-display text-3xl leading-none font-bold">
          {song.title}
        </h2>
        <p className="mt-1.5 truncate text-sm text-muted-foreground">
          {[song.artist, `${song.measures} compasso${song.measures === 1 ? "" : "s"}`, `${song.bpm} BPM`]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild className="rounded-full">
          <Link to={`/repertorio/${song.id}`}>
            <PlayIcon data-icon="inline-start" className="fill-current" />
            Tocar de novo
          </Link>
        </Button>
        <Button variant="ghost" asChild className="rounded-full">
          <Link to="/repertorio">
            <ListMusicIcon data-icon="inline-start" />
            Todas as músicas
          </Link>
        </Button>
      </div>
    </Panel>
  )
}
