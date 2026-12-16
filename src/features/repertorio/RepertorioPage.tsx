import { useEffect, useId, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router"
import {
  AudioLinesIcon,
  FileDownIcon,
  LoaderCircleIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RotateCwIcon,
  SearchIcon,
  SplitIcon,
  MonitorPlayIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { EmptyState, Page, PageHeader } from "@/components/layout/Page"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Segmented } from "@/components/ui/segmented"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

import { loadRepertorio, saveSong, uploadSource, useRepertorio } from "./api"
import { ImportDialog, type ImportResult } from "./import/ImportDialog"
import { newSong, type SongSummary, type TimeSig } from "./model"
import { useRepPrefs } from "./prefs"
import { DeleteSongDialog } from "./SongActions"
import { TUNINGS, tuningMidi } from "./tunings"

const TIME_SIGS: { value: string; ts: TimeSig }[] = [
  { value: "4/4", ts: [4, 4] },
  { value: "3/4", ts: [3, 4] },
  { value: "6/8", ts: [6, 8] },
  { value: "2/4", ts: [2, 4] },
  { value: "12/8", ts: [12, 8] },
]

export function RepertorioPage() {
  const { status, error, items } = useRepertorio()
  const [query, setQuery] = useState("")
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)
  const navigate = useNavigate()
  const searchId = useId()

  useEffect(() => {
    void loadRepertorio()
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((s) => `${s.title} ${s.artist ?? ""} ${s.sections.join(" ")}`.toLowerCase().includes(q))
  }, [items, query])

  const importSong = async (r: ImportResult) => {
    const song = newSong({
      title: r.meta.title?.trim() || "Música importada",
      artist: r.meta.artist,
      tuning: r.meta.tuning,
      capo: r.meta.capo,
      bpm: r.meta.bpm,
      ts: r.meta.ts,
      measures: r.measures,
    })
    if (r.file) song.source = r.file.source
    let saved = await saveSong(song)
    if (r.file) {
      // guarda o arquivo para trocar de pista depois sem importar de novo
      try {
        await uploadSource(saved.id, r.file.bytes)
      } catch {
        saved = await saveSong({ ...saved, source: undefined })
        toast("Não deu para guardar o arquivo original; para trocar de pista depois, será preciso escolhê-lo de novo.")
      }
    }
    r.warnings.forEach((w) => toast(w))
    setImporting(false)
    navigate(`/repertorio/${saved.id}/editar`)
  }

  return (
    <Page>
      <PageHeader
        title="Repertório"
        description="Suas músicas do jeito que você toca: a tablatura da versão que você quer, a gravação tocando junto e o trecho difícil em loop."
        actions={
          <>
            <Button variant="outline" size="lg" onClick={() => setImporting(true)}>
              <FileDownIcon data-icon="inline-start" />
              Importar
            </Button>
            <Button size="lg" onClick={() => setCreating(true)}>
              <PlusIcon data-icon="inline-start" />
              Nova música
            </Button>
          </>
        }
      />

      {status === "error" && (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível abrir o repertório</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {error}
            <Button variant="outline" size="sm" onClick={() => void loadRepertorio(true)}>
              <RotateCwIcon data-icon="inline-start" />
              Tentar de novo
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {status !== "error" && (status === "loading" || status === "idle") && items.length === 0 && (
        <div className="flex flex-col gap-2" aria-busy>
          {[0, 1, 2].map((k) => (
            <div key={k} className="h-20 animate-pulse rounded-xl bg-surface-2/60" />
          ))}
        </div>
      )}

      {status === "ready" && items.length === 0 && (
        <EmptyState
          title="Comece pela parte que você mais quer tocar"
          action={
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setCreating(true)}>
                <PlusIcon data-icon="inline-start" />
                Escrever do zero
              </Button>
              <Button variant="outline" onClick={() => setImporting(true)}>
                <FileDownIcon data-icon="inline-start" />
                Importar Guitar Pro ou texto
              </Button>
            </div>
          }
        >
          <p>
            Pode ser a música inteira ou só um riff ou um solo. Escreva nota por nota no teclado, ou importe uma tab
            pronta e ajuste o trecho que é diferente na versão que você ouve. Depois, coloque a gravação para tocar junto.
          </p>
        </EmptyState>
      )}

      {items.length > 0 && (
        <section aria-label="Músicas" className="flex flex-col gap-4">
          <div className="relative max-w-md">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Label htmlFor={searchId} className="sr-only">
              Buscar música
            </Label>
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por música, artista ou seção"
              className="h-11 pl-9 text-base"
            />
          </div>
          <ul className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-surface-2/60 shadow-panel">
            {filtered.map((s) => (
              <SongRow key={s.id} song={s} />
            ))}
            {filtered.length === 0 && <li className="p-6 text-muted-foreground">Nenhuma música com “{query}”.</li>}
          </ul>
        </section>
      )}

      <NewSongDialog open={creating} onClose={() => setCreating(false)} />
      <ImportDialog open={importing} purpose="nova" onClose={() => setImporting(false)} onImport={importSong} />
    </Page>
  )
}

function SongRow({ song }: { song: SongSummary }) {
  const lastPlayed = useRepPrefs((s) => s.songs[song.id]?.lastPlayed)
  const [deleting, setDeleting] = useState(false)
  return (
    <li className="flex items-center transition-colors has-[a:hover]:bg-surface-3/60">
      <Link
        to={`/repertorio/${song.id}`}
        className="group grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 py-4 pr-2 pl-5 outline-none focus-visible:bg-surface-3/70 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]"
      >
        <div className="min-w-0">
          <p className="truncate font-display text-2xl leading-tight font-bold group-hover:text-primary">{song.title}</p>
          <p className="truncate text-sm text-muted-foreground">
            {song.artist ?? "Artista não informado"} · {song.measures} compasso{song.measures === 1 ? "" : "s"} · {song.bpm} BPM
          </p>
        </div>
        <ul aria-label="Seções" className="hidden min-w-0 flex-wrap gap-1.5 md:flex">
          {song.sections.slice(0, 5).map((sec, k) => (
            <li key={`${sec}-${k}`} className="rounded-md bg-brass/15 px-2 py-0.5 text-xs font-semibold text-brass">
              {sec}
            </li>
          ))}
          {song.sections.length > 5 && <li className="px-1 text-xs text-muted-foreground">+{song.sections.length - 5}</li>}
        </ul>
        <div className="flex items-center gap-3 text-muted-foreground">
          {song.audio === "file" && <AudioLinesIcon className="size-5" aria-label="Tem gravação" />}
          {song.audio === "youtube" && <MonitorPlayIcon className="size-5" aria-label="Tem vídeo do YouTube" />}
          {song.stems && <SplitIcon className="size-5 text-primary" aria-label="Faixas separadas" />}
          <span className="hidden text-xs tabular-nums sm:inline">
            {lastPlayed ? `Praticou ${relative(lastPlayed)}` : `Editada ${relative(song.updatedAt)}`}
          </span>
        </div>
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Ações para ${song.title}`} className="mr-3 shrink-0 text-muted-foreground">
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuItem asChild>
            <Link to={`/repertorio/${song.id}/editar`}>
              <PencilIcon />
              Editar tablatura
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
            <Trash2Icon />
            Apagar música
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteSongDialog song={song} open={deleting} onClose={() => setDeleting(false)} />
    </li>
  )
}

function relative(iso: string) {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000)
  if (days <= 0) return "hoje"
  if (days === 1) return "ontem"
  if (days < 30) return `há ${days} dias`
  return new Date(iso).toLocaleDateString("pt-BR")
}

function NewSongDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [title, setTitle] = useState("")
  const [artist, setArtist] = useState("")
  const [tuningId, setTuningId] = useState("padrao")
  const [bpm, setBpm] = useState(100)
  const [ts, setTs] = useState("4/4")
  const [capo, setCapo] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ids = { title: useId(), artist: useId(), tuning: useId(), bpm: useId(), capo: useId() }

  const create = async () => {
    setError(null)
    if (!title.trim()) return setError("Dê um nome para a música (ou para o trecho, ex.: “Solo de November Rain”).")
    setBusy(true)
    try {
      const tuning = tuningMidi(TUNINGS.find((t) => t.id === tuningId) ?? TUNINGS[0])
      const sig = TIME_SIGS.find((t) => t.value === ts)!.ts
      const song = newSong({
        title: title.trim(),
        artist: artist.trim() || undefined,
        tuning,
        bpm: Math.max(20, Math.min(400, Math.round(bpm) || 100)),
        ts: sig,
        capo,
      })
      const saved = await saveSong(song)
      onClose()
      navigate(`/repertorio/${saved.id}/editar`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-bold">Nova música</DialogTitle>
          <DialogDescription>Os dados podem mudar depois. O que importa agora é começar a escrever.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            void create()
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor={ids.title}>Música ou trecho</Label>
              <Input id={ids.title} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoFocus className="h-10 text-base" />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor={ids.artist}>Artista (opcional)</Label>
              <Input id={ids.artist} value={artist} onChange={(e) => setArtist(e.target.value)} maxLength={120} className="h-10 text-base" />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor={ids.tuning}>Afinação</Label>
              <Select value={tuningId} onValueChange={setTuningId}>
                <SelectTrigger id={ids.tuning} className="h-10! w-full text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-80">
                  {(["popular", "outras"] as const).map((g) => (
                    <SelectGroup key={g}>
                      {g === "outras" && <SelectSeparator />}
                      <SelectLabel>{g === "popular" ? "Mais usadas" : "Outras"}</SelectLabel>
                      {TUNINGS.filter((t) => t.group === g).map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          <span className="font-medium">{t.name}</span>
                          <span className="text-muted-foreground">{t.strings.map((n) => n.replace(/\d/, "")).join(" ")}</span>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={ids.bpm}>Andamento (BPM)</Label>
              <Input
                id={ids.bpm}
                type="number"
                min={20}
                max={400}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="h-10 text-base tabular-nums"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={ids.capo}>Capotraste</Label>
              <Input
                id={ids.capo}
                type="number"
                min={0}
                max={12}
                value={capo}
                onChange={(e) => setCapo(Math.max(0, Math.min(12, Number(e.target.value) || 0)))}
                className="h-10 text-base tabular-nums"
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <span className="text-sm font-medium">Compasso</span>
              <Segmented
                value={ts}
                onValueChange={setTs}
                aria-label="Compasso"
                options={TIME_SIGS.map((t) => ({ value: t.value, label: t.value }))}
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy} className={cn(busy && "opacity-80")}>
              {busy ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
              Criar e escrever
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
