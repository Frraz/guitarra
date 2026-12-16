import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router"
import {
  ArrowLeftRightIcon,
  LoaderCircleIcon,
  Maximize2Icon,
  MoreHorizontalIcon,
  PencilIcon,
  RepeatIcon,
  RotateCwIcon,
  SkipBackIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Chip, Page, Panel } from "@/components/layout/Page"
import { ChordDiagram } from "@/components/chord/ChordDiagram"
import { PlayerHeader, StudioGrid } from "@/components/practice/PlayerLayout"
import { FocusStage, PlayButton } from "@/components/practice/Transport"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Kbd } from "@/components/ui/kbd"
import { Segmented } from "@/components/ui/segmented"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { keyOwnership } from "@/hooks/use-transport-hotkeys"
import { cn } from "@/lib/utils"
import { findChord } from "@/features/chords/catalog"
import { Fretboard, type Dot } from "@/features/solo/Fretboard"

import { fetchSong, saveSong } from "./api"
import { formatTime, useSongAudio } from "./audio/load"
import { buildTimeline, measureAtQ, noteNameAt, sectionsOf, type Song } from "./model"
import { AudioPanel, MixerPanel, SpeedPitchPanel } from "./player/PlayerPanels"
import { DeleteSongDialog, useTrackSwitch } from "./SongActions"
import { useSongPlayer } from "./player/use-song-player"
import type { YTPlayer } from "./player/youtube"
import { useRepPrefs, useSongPrefs, type SongPrefs } from "./prefs"
import { tuningName } from "./tunings"
import { TabSheet, type Selection } from "./view/TabSheet"

export function SongPlayerPage() {
  const { id = "" } = useParams()
  const [song, setSong] = useState<Song | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  // trocar a pista recria o player (posição, loop e linha do tempo mudam)
  const [round, setRound] = useState(0)
  useEffect(() => {
    let cancelled = false
    fetchSong(id)
      .then((s) => !cancelled && setSong(s))
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [id, attempt])
  const load = () => {
    setError(null)
    setAttempt((n) => n + 1)
  }

  if (error)
    return (
      <Page width="reading">
        <Alert variant="destructive">
          <AlertTitle>Não foi possível abrir a música</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {error}
            <Button variant="outline" size="sm" onClick={load}>
              <RotateCwIcon data-icon="inline-start" />
              Tentar de novo
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/repertorio">Voltar ao repertório</Link>
            </Button>
          </AlertDescription>
        </Alert>
      </Page>
    )
  if (!song)
    return (
      <Page width="studio" density="tight" aria-busy>
        <div className="h-24 w-2/3 animate-pulse rounded-xl bg-surface-2/60" />
        <div className="h-[28rem] animate-pulse rounded-xl bg-paper/10" />
      </Page>
    )
  return (
    <SongPlayer
      key={`${song.id}:${round}`}
      song={song}
      setSong={setSong}
      onReplaced={(s) => {
        setSong(s)
        setRound((n) => n + 1)
      }}
    />
  )
}

function SongPlayer({
  song,
  setSong,
  onReplaced,
}: {
  song: Song
  setSong: (s: Song) => void
  onReplaced: (s: Song) => void
}) {
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const trackSwitch = useTrackSwitch(song, onReplaced)
  const stored = useSongPrefs(song.id)
  const storedSynth = useRepPrefs((s) => s.songs[song.id]?.synthOn)
  // com gravação, a guitarra da tab começa calada (a gravação já tem guitarra)
  const prefs: SongPrefs & { synthOn: boolean } = { ...stored, synthOn: storedSynth ?? !song.audio }
  const setPrefs = useCallback((patch: Partial<SongPrefs>) => useRepPrefs.getState().setSong(song.id, patch), [song.id])
  const labels = useRepPrefs((s) => s.labels)
  const showFretboard = useRepPrefs((s) => s.showFretboard)
  const setGlobal = useRepPrefs((s) => s.set)

  const audio = useSongAudio(song, prefs.useStems)
  const [youtube, setYouTube] = useState<YTPlayer | null>(null)
  const { playing, loop, toggle, getPositionQ, getAudioTime, player } = useSongPlayer(song, {
    original: audio.original,
    stems: audio.stems,
    youtube: song.audio?.kind === "youtube" ? youtube : null,
    prefs,
  })

  const [measure, setMeasure] = useState(0)
  const [stage, setStage] = useState(false)
  const [chordTip, setChordTip] = useState<{ cid: string; ch: string; rect: DOMRect } | null>(null)
  const loopAnchor = useRef<number | null>(null)

  const timeline = useMemo(() => buildTimeline(song), [song])
  const sections = useMemo(() => sectionsOf(song.measures), [song.measures])
  const currentSection = sections.findLast((s) => s.from <= measure)

  const updateSong = useCallback(
    async (next: Song) => {
      setSong(next)
      try {
        setSong(await saveSong(next))
      } catch (e) {
        toast.error(`Não salvou: ${(e as Error).message}`)
      }
    },
    [setSong]
  )

  const seekMeasure = useCallback(
    (m: number) => {
      const target = Math.max(0, Math.min(song.measures.length - 1, m))
      player.seekQ(timeline.measures[target]?.q ?? 0)
      setMeasure(target)
    },
    [player, timeline, song.measures.length]
  )

  const loopSection = useCallback(
    (from: number, to: number) => {
      const same = loop && loop.from === from && loop.to === to
      player.setLoop(same ? null : { from, to })
      if (!same && !player.isPlaying()) seekMeasure(from)
    },
    [loop, player, seekMeasure]
  )

  const onBeatPointer = useCallback(
    (pos: Selection, event: React.PointerEvent) => {
      if (event.shiftKey) {
        const a = loopAnchor.current ?? measure
        player.setLoop({ from: Math.min(a, pos.m), to: Math.max(a, pos.m) })
        return
      }
      loopAnchor.current = pos.m
      const b = timeline.measures[pos.m]?.beats[pos.i]
      if (b) player.seekQ(b.q)
      setMeasure(pos.m)
    },
    [player, timeline, measure]
  )

  // atalhos
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const owner = keyOwnership(e.target)
      if (owner === "all") return
      switch (e.key) {
        case " ":
          e.preventDefault()
          if (e.repeat) return
          if (e.target instanceof HTMLElement && e.target.closest("button, a, [role='radio']")) e.target.blur()
          toggle()
          break
        case "ArrowRight":
          if (owner === "arrows") return
          e.preventDefault()
          seekMeasure(measureAtQ(timeline, player.positionQ()) + 1)
          break
        case "ArrowLeft":
          if (owner === "arrows") return
          e.preventDefault()
          seekMeasure(measureAtQ(timeline, player.positionQ()) - 1)
          break
        case "Home":
          e.preventDefault()
          seekMeasure(loop?.from ?? 0)
          break
        case "l":
        case "L":
          if (currentSection) loopSection(currentSection.from, currentSection.to)
          break
        case "f":
        case "F":
          setStage((v) => !v)
          break
        case "n":
        case "N":
          setGlobal({ labels: labels === "casa" ? "nota" : "casa" })
          break
        case "[":
          setPrefs({ speed: Math.max(0.25, Math.round((prefs.speed - 0.05) * 100) / 100) })
          break
        case "]":
          setPrefs({ speed: Math.min(1.5, Math.round((prefs.speed + 0.05) * 100) / 100) })
          break
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [toggle, seekMeasure, timeline, player, loop, currentSection, loopSection, setGlobal, labels, setPrefs, prefs.speed])

  const clock = player.getClock()
  const loopTimes: [number, number] | null = loop
    ? [clock.timeAt(timeline.measures[loop.from]?.q ?? 0), clock.timeAt((timeline.measures[loop.to]?.q ?? 0) + (timeline.measures[loop.to]?.len ?? 0))]
    : null

  const tip = chordTip?.cid ? findChord(chordTip.cid) : undefined

  const sheet = (
    <TabSheet
      song={song}
      labels={labels}
      loop={loop}
      getPositionQ={getPositionQ}
      playing={playing}
      stage={stage}
      onBeatPointer={onBeatPointer}
      onMeasureChange={setMeasure}
      onChordHover={setChordTip}
    />
  )

  return (
    <Page width="studio" density="tight">
      <PlayerHeader
        back={{ href: "/repertorio", label: "Repertório" }}
        title={song.title}
        goal={song.artist}
        chips={
          <>
            <li>
              <Chip>{tuningName(song.tuning)}</Chip>
            </li>
            {song.capo > 0 && (
              <li>
                <Chip tone="accent">Capotraste na casa {song.capo}</Chip>
              </li>
            )}
            <li>
              <Chip>
                {song.bpm} BPM · {song.ts[0]}/{song.ts[1]}
              </Chip>
            </li>
            <li>
              <Chip>{song.measures.length} compassos</Chip>
            </li>
          </>
        }
        actions={
          <>
            <Button variant="outline" size="lg" asChild>
              <Link to={`/repertorio/${song.id}/editar`}>
                <PencilIcon data-icon="inline-start" />
                Editar tablatura
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon-lg" aria-label="Mais ações da música">
                  {trackSwitch.opening ? <LoaderCircleIcon className="animate-spin" /> : <MoreHorizontalIcon />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-60">
                <DropdownMenuItem disabled={trackSwitch.opening} onSelect={() => void trackSwitch.start()}>
                  <ArrowLeftRightIcon />
                  <span className="flex flex-col">
                    Trocar pista ou trecho
                    {song.source && (
                      <span className="text-xs text-muted-foreground">Agora: {song.source.trackName}</span>
                    )}
                  </span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                  <Trash2Icon />
                  Apagar música
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {trackSwitch.dialog}
            <DeleteSongDialog
              song={song}
              open={deleting}
              onClose={() => setDeleting(false)}
              onDeleted={() => navigate("/repertorio")}
            />
          </>
        }
      />

      {sections.length > 0 && (
        <nav aria-label="Seções da música" className="flex flex-wrap gap-2">
          {sections.map((s) => {
            const here = currentSection?.from === s.from
            const looped = loop?.from === s.from && loop?.to === s.to
            return (
              <div
                key={s.from}
                className={cn(
                  "flex items-stretch overflow-hidden rounded-lg border transition-colors",
                  looped ? "border-primary/70 bg-primary/12" : here ? "border-brass/60 bg-surface-3" : "border-border bg-surface-2/70"
                )}
              >
                <button
                  type="button"
                  onClick={() => seekMeasure(s.from)}
                  className="px-3 py-1.5 text-sm font-semibold outline-none hover:bg-surface-3 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {s.name}
                  <span className="ml-2 text-xs font-normal text-muted-foreground tabular-nums">
                    {s.from + 1}–{s.to + 1}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={looped ? `Parar de repetir ${s.name}` : `Repetir ${s.name}`}
                  aria-pressed={looped}
                  title={looped ? "Parar de repetir" : "Repetir esta parte"}
                  onClick={() => loopSection(s.from, s.to)}
                  className={cn(
                    "border-l border-border/70 px-2 outline-none hover:bg-surface-3 focus-visible:ring-3 focus-visible:ring-ring/50",
                    looped ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  <RepeatIcon className="size-4" aria-hidden />
                </button>
              </div>
            )
          })}
        </nav>
      )}

      <StudioGrid
        stage={
          <>
            {stage ? (
              <Panel tone="sunken" pad="md" className="text-sm text-muted-foreground">
                Modo palco aberto em tela cheia. <Kbd>F</Kbd> ou <Kbd>Esc</Kbd> para voltar.
              </Panel>
            ) : (
              sheet
            )}
            {showFretboard && <LiveFretboard song={song} getPositionQ={getPositionQ} timeline={timeline} playing={playing} />}
            <RepDock
              song={song}
              playing={playing}
              toggle={toggle}
              measure={measure}
              loop={loop}
              clearLoop={() => player.setLoop(null)}
              restart={() => seekMeasure(loop?.from ?? 0)}
              speed={prefs.speed}
              getAudioTime={getAudioTime}
              hasAudio={Boolean(song.audio)}
              onStage={() => setStage(true)}
            />
            <Hints />
          </>
        }
        console={
          <>
            <AudioPanel
              song={song}
              audio={audio}
              player={player}
              getAudioTime={getAudioTime}
              loopTimes={loopTimes}
              onSongChange={updateSong}
              onYouTube={setYouTube}
              currentMeasure={measure}
            />
            <SpeedPitchPanel prefs={prefs} onChange={setPrefs} youtube={song.audio?.kind === "youtube"} />
            <MixerPanel song={song} prefs={prefs} onChange={setPrefs} onSongChange={updateSong} />
            <ViewPanel />
            {song.notes && (
              <Panel tone="sunken" pad="md">
                <h2 className="mb-2 font-display text-xl font-bold">Anotações</h2>
                <p className="text-sm whitespace-pre-line text-muted-foreground">{song.notes}</p>
              </Panel>
            )}
          </>
        }
      />

      <FocusStage
        open={stage}
        onClose={() => setStage(false)}
        title={currentSection ? `${song.title} · ${currentSection.name}` : song.title}
        footer={
          <>
            <span className="font-display text-2xl font-bold text-muted-foreground tabular-nums">
              Compasso {measure + 1} de {song.measures.length}
            </span>
            <span className="font-display text-4xl font-extrabold tabular-nums">{Math.round(prefs.speed * 100)}%</span>
            <PlayButton active={playing} onToggle={toggle} owner="repertorio" size="lg" />
          </>
        }
      >
        <div className="flex min-h-0 flex-1 flex-col justify-center">{stage && sheet}</div>
      </FocusStage>

      {tip && chordTip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-50 w-40 rounded-xl border border-border bg-popover p-2 shadow-lift"
          style={{ left: chordTip.rect.left, top: chordTip.rect.top - 8, transform: "translateY(-100%)" }}
        >
          <ChordDiagram chord={tip} />
        </div>
      )}
    </Page>
  )
}

/** Doca do transporte do repertório: tocar, onde está, repetir. */
function RepDock({
  song,
  playing,
  toggle,
  measure,
  loop,
  clearLoop,
  restart,
  speed,
  getAudioTime,
  hasAudio,
  onStage,
}: {
  song: Song
  playing: boolean
  toggle: () => void
  measure: number
  loop: { from: number; to: number } | null
  clearLoop: () => void
  restart: () => void
  speed: number
  getAudioTime: () => number
  hasAudio: boolean
  onStage: () => void
}) {
  const timeRef = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!hasAudio) return
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (timeRef.current) timeRef.current.textContent = formatTime(getAudioTime())
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [getAudioTime, hasAudio])

  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 md:bottom-4">
      <div
        role="toolbar"
        aria-label="Transporte"
        className="flex flex-wrap items-center gap-x-3 gap-y-3 rounded-2xl border border-border bg-rail/92 px-2.5 py-2.5 shadow-lift backdrop-blur-md sm:gap-x-5 sm:px-4 sm:py-3"
      >
        <PlayButton active={playing} onToggle={toggle} owner="repertorio" />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Voltar ao começo" onClick={restart}>
              <SkipBackIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            Voltar ao começo {loop ? "do trecho" : "da música"} <Kbd>Home</Kbd>
          </TooltipContent>
        </Tooltip>
        <div className="flex flex-col leading-tight" aria-live="polite">
          <span className="font-display text-2xl font-bold tabular-nums">
            {measure + 1}
            <span className="text-base font-medium text-muted-foreground"> / {song.measures.length}</span>
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {hasAudio && <span ref={timeRef}>0:00</span>}
            {hasAudio && " · "}
            {Math.round(song.bpm * speed)} BPM{speed !== 1 && ` (${Math.round(speed * 100)}%)`}
          </span>
        </div>
        {loop && (
          <span className="flex items-center gap-1 rounded-full border border-primary/60 bg-primary/10 py-1 pr-1 pl-3 text-sm font-semibold text-primary">
            <RepeatIcon className="size-4" aria-hidden />
            {loop.from === loop.to ? `Compasso ${loop.from + 1}` : `${loop.from + 1}–${loop.to + 1}`}
            <button
              type="button"
              onClick={clearLoop}
              aria-label="Parar de repetir"
              className="rounded-full p-1 outline-none hover:bg-primary/20 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <XIcon className="size-3.5" aria-hidden />
            </button>
          </span>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" onClick={onStage} className="ml-auto max-sm:size-10 max-sm:px-0" aria-label="Modo palco">
              <Maximize2Icon data-icon="inline-start" />
              <span className="hidden sm:inline">Palco</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            Tela cheia, tab grande <Kbd>F</Kbd>
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}

function ViewPanel() {
  const labels = useRepPrefs((s) => s.labels)
  const showFretboard = useRepPrefs((s) => s.showFretboard)
  const set = useRepPrefs((s) => s.set)
  return (
    <Panel tone="sunken" pad="md" className="flex flex-col gap-4">
      <h2 className="font-display text-xl leading-none font-bold text-foreground/90">Ver</h2>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">Na tab</span>
        <Segmented
          value={labels}
          onValueChange={(v) => set({ labels: v as "casa" | "nota" })}
          aria-label="O que aparece nas cordas"
          options={[
            { value: "casa", label: "Casa" },
            { value: "nota", label: "Nota" },
          ]}
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">Braço ao vivo</span>
        <Segmented
          value={showFretboard ? "sim" : "nao"}
          onValueChange={(v) => set({ showFretboard: v === "sim" })}
          aria-label="Mostrar o braço"
          options={[
            { value: "sim", label: "Mostrar" },
            { value: "nao", label: "Esconder" },
          ]}
        />
      </div>
    </Panel>
  )
}

function Hints() {
  const item = (keys: string[], text: string) => (
    <span className="flex items-center gap-1.5">
      {keys.map((k) => (
        <Kbd key={k}>{k}</Kbd>
      ))}
      {text}
    </span>
  )
  return (
    <section aria-label="Atalhos de teclado" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
      {item(["Espaço"], "tocar ou parar")}
      {item(["←", "→"], "compasso")}
      {item(["L"], "repetir a parte")}
      {item(["Shift", "clique"], "repetir do compasso marcado até aqui")}
      {item(["[", "]"], "velocidade")}
      {item(["N"], "casa ou nota")}
      {item(["F"], "palco")}
    </section>
  )
}

/** O braço mostrando as notas do tempo que está soando (ou do cursor parado). */
function LiveFretboard({
  song,
  getPositionQ,
  timeline,
  playing,
}: {
  song: Song
  getPositionQ: () => number
  timeline: ReturnType<typeof buildTimeline>
  playing: boolean
}) {
  const [key, setKey] = useState("")
  useEffect(() => {
    let raf = 0
    let last = ""
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const q = getPositionQ()
      const m = measureAtQ(timeline, q)
      const tm = timeline.measures[m]
      if (!tm) return
      let bi = 0
      while (bi + 1 < tm.beats.length && tm.beats[bi + 1].q <= q + 1e-6) bi++
      const k = `${m}-${bi}`
      if (k !== last) {
        last = k
        setKey(k)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [getPositionQ, timeline, playing])

  const [m, i] = key ? key.split("-").map(Number) : [0, 0]
  const beat = song.measures[m]?.beats[i]
  const frets = song.measures.flatMap((mm) => mm.beats.flatMap((b) => b.n.map((n) => n.f))).filter((f) => f > 0)
  const lo = frets.length ? Math.min(...frets) : 0
  const hi = frets.length ? Math.max(...frets) : 12
  const from = lo <= 3 ? 0 : lo - 1
  const to = Math.min(24, Math.max(from + 12, hi + 1))
  const dots: Dot[] = (beat?.n ?? [])
    .filter((n) => n.t !== "x")
    .map((n) => ({ string: n.s, fret: n.f, kind: "active", label: noteNameAt(song.tuning, song.capo, n) }))

  return (
    <Panel tone="sunken" pad="sm" className="overflow-x-auto">
      <Fretboard from={from} to={to} dots={dots} label="Braço: notas que estão soando" />
    </Panel>
  )
}
