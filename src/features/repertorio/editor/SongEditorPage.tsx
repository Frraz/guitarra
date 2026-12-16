import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useParams } from "react-router"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ClipboardPasteIcon,
  CloudAlertIcon,
  CopyIcon,
  FileDownIcon,
  LoaderCircleIcon,
  PlayIcon,
  PlusIcon,
  Redo2Icon,
  RotateCwIcon,
  SquareIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { Page } from "@/components/layout/Page"
import { PlayerHeader, StudioGrid } from "@/components/practice/PlayerLayout"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { keyOwnership } from "@/hooks/use-transport-hotkeys"
import { cn } from "@/lib/utils"
import { schedulePluck } from "@/lib/audio/pluck"
import { resumeAudio } from "@/lib/audio/audio-context"
import { midiToFrequency } from "@/lib/music/notes"

import { fetchSong } from "../api"
import { ImportDialog, type ImportResult } from "../import/ImportDialog"
import { buildTimeline, DURS, timeSigs, type Dur, type Measure, type Song, type Tech, type Tuplet } from "../model"
import { soundingMidi } from "../player/synth"
import { useSongPlayer } from "../player/use-song-player"
import { useRepPrefs, useSongPrefs } from "../prefs"
import { tuningName } from "../tunings"
import { TabSheet, type Selection } from "../view/TabSheet"
import { BeatInspector, MeasureInspector, SongInfo } from "./Inspector"
import {
  beatAt,
  copyMeasures,
  cycleBend,
  deleteBeat,
  deleteMeasures,
  insertBeat,
  insertMeasure,
  moveLeft,
  moveRight,
  noteAt,
  pasteMeasures,
  removeNote,
  setDuration,
  setFret,
  setStroke,
  setTuplet,
  toggleBeatFlag,
  toggleNoteFlag,
  toggleTech,
} from "./ops"
import { useEditor } from "./use-editor"

export function SongEditorPage() {
  const { id = "" } = useParams()
  const [song, setSong] = useState<Song | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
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
  return <Editor key={song.id} initial={song} />
}

const DUR_NAMES: Record<Dur, string> = {
  1: "Semibreve",
  2: "Mínima",
  4: "Semínima",
  8: "Colcheia",
  16: "Semicolcheia",
  32: "Fusa",
}

const TECH_TOOLS: { tech: Tech; label: string; name: string; key: string }[] = [
  { tech: "h", label: "h", name: "Hammer-on", key: "H" },
  { tech: "p", label: "p", name: "Pull-off", key: "P" },
  { tech: "s", label: "/", name: "Slide", key: "S" },
  { tech: "b", label: "b", name: "Bend (toque de novo para ½, 1, 1½, 2 tons)", key: "B" },
  { tech: "br", label: "br", name: "Bend e volta", key: "R" },
  { tech: "x", label: "x", name: "Nota morta (abafada)", key: "X" },
  { tech: "hn", label: "<>", name: "Harmônico natural", key: "N" },
  { tech: "t", label: "T", name: "Tapping", key: "T" },
]

function Editor({ initial }: { initial: Song }) {
  const ed = useEditor(initial)
  const { song, apply, sel, setSel, range, setRange } = ed
  const [importing, setImporting] = useState(false)
  const chordRef = useRef<HTMLInputElement>(null)
  const lyricRef = useRef<HTMLInputElement>(null)
  const typed = useRef<{ at: number; key: string; value: number } | null>(null)
  const clipboard = useRef<Measure[] | null>(null)
  const anchor = useRef<number | null>(null)
  const prefs = useSongPrefs(song.id)
  const distorted = useRepPrefs((s) => s.distorted)
  const labels = useRepPrefs((s) => s.labels)

  // tocar no editor: só a tab (e o clique, se ligado); a gravação fica no player
  const editorPrefs = useMemo(() => ({ ...prefs, synthOn: true, synth: Math.max(0.5, prefs.synth), music: 0 }), [prefs])
  const noStems = useMemo(() => ({}), [])
  const { playing, getPositionQ, player } = useSongPlayer(song, { stems: noStems, youtube: null, prefs: editorPrefs })
  const timeline = useMemo(() => buildTimeline(song), [song])

  const beat = beatAt(song, sel)

  /** Toca a nota da casa digitada, para conferir de ouvido. */
  const audition = useCallback(
    async (s: Song, at: Selection) => {
      const note = noteAt(s, at)
      if (!note || note.t === "x") return
      const ctx = await resumeAudio()
      schedulePluck(ctx, midiToFrequency(soundingMidi(note, { tuning: s.tuning, capo: s.capo, transpose: 0 })), {
        volume: 0.55,
        duration: 1.4,
        distorted,
      })
    },
    [distorted]
  )

  const go = useCallback(
    (next: Selection, extend = false) => {
      if (extend) {
        const a = anchor.current ?? sel.m
        anchor.current = a
        setRange({ from: Math.min(a, next.m), to: Math.max(a, next.m) })
      } else {
        anchor.current = null
        setRange(null)
      }
      setSel(next)
    },
    [sel.m, setRange, setSel]
  )

  const typeDigit = useCallback(
    (digit: number) => {
      const now = performance.now()
      const key = `${sel.m}-${sel.i}-${sel.s}`
      const prev = typed.current
      let fret = digit
      // dois dígitos seguidos na mesma corda viram uma casa (1 e 2 = 12)
      if (prev && prev.key === key && now - prev.at < 900 && prev.value * 10 + digit <= 24) fret = prev.value * 10 + digit
      typed.current = { at: now, key, value: fret }
      const next = setFret(song, sel, fret)
      apply(next)
      void audition(next, sel)
    },
    [sel, song, apply, audition]
  )

  const copy = useCallback(
    (cut: boolean) => {
      const r = range ?? { from: sel.m, to: sel.m }
      clipboard.current = copyMeasures(song, r.from, r.to)
      if (cut) {
        apply((s) => deleteMeasures(s, r.from, r.to))
        go({ ...sel, m: Math.max(0, r.from - 1), i: 0 })
      }
      toast(`${r.to - r.from + 1} compasso${r.to > r.from ? "s" : ""} ${cut ? "recortado" : "copiado"}${r.to > r.from ? "s" : ""}`)
    },
    [range, sel, song, apply, go]
  )

  const paste = useCallback(() => {
    const clip = clipboard.current
    if (!clip?.length) return toast("Nada copiado ainda. Selecione compassos e use Ctrl+C.")
    const after = range?.to ?? sel.m
    apply((s) => pasteMeasures(s, after, clip))
    go({ m: after + 1, i: 0, s: sel.s })
    setRange({ from: after + 1, to: after + clip.length })
  }, [range, sel, apply, go, setRange])

  const playFromCursor = useCallback(() => {
    if (player.isPlaying()) return player.stop()
    const b = timeline.measures[sel.m]?.beats[sel.i]
    player.stopAt(b?.q ?? 0)
    void player.play(b?.q ?? 0)
  }, [player, timeline, sel])

  // teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (keyOwnership(e.target) === "all") return
      const k = e.key
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl) {
        const lower = k.toLowerCase()
        if (lower === "z" && !e.shiftKey) ed.undo()
        else if ((lower === "z" && e.shiftKey) || lower === "y") ed.redo()
        else if (lower === "c") copy(false)
        else if (lower === "x") copy(true)
        else if (lower === "v") paste()
        else if (lower === "s") void ed.flush()
        else return
        e.preventDefault()
        return
      }
      if (e.altKey) return
      if (/^[0-9]$/.test(k)) {
        e.preventDefault()
        typeDigit(Number(k))
        return
      }
      const lower = k.toLowerCase()
      const handled = (() => {
        switch (k) {
          case "ArrowRight": {
            if (e.shiftKey) return go({ ...sel, m: Math.min(song.measures.length - 1, sel.m + 1), i: 0 }, true)
            const r = moveRight(song, sel)
            if (r.song !== song) apply(r.song)
            return go(r.sel)
          }
          case "ArrowLeft":
            if (e.shiftKey) return go({ ...sel, m: Math.max(0, sel.m - 1), i: 0 }, true)
            return go(moveLeft(song, sel))
          case "ArrowUp":
            return go({ ...sel, s: Math.min(5, sel.s + 1) })
          case "ArrowDown":
            return go({ ...sel, s: Math.max(0, sel.s - 1) })
          case "Home":
            return go({ ...sel, i: 0 })
          case "End":
            return go({ ...sel, i: song.measures[sel.m].beats.length - 1 })
          case "PageDown":
            return go({ ...sel, m: Math.min(song.measures.length - 1, sel.m + 1), i: 0 })
          case "PageUp":
            return go({ ...sel, m: Math.max(0, sel.m - 1), i: 0 })
          case "Delete":
          case "Backspace":
            if (range) {
              apply((s) => deleteMeasures(s, range.from, range.to))
              return go({ ...sel, m: Math.max(0, range.from - 1), i: 0 })
            }
            if (noteAt(song, sel)) return apply(removeNote(song, sel))
            if (k === "Backspace" && song.measures[sel.m].beats.length > 1) {
              apply(deleteBeat(song, sel))
              return go({ ...sel, i: Math.max(0, sel.i - 1) })
            }
            return
          case "Insert":
            return apply(insertBeat(song, sel, false))
          case "Enter":
            apply(insertMeasure(song, sel.m + 1, beat?.d ?? 8))
            return go({ ...sel, m: sel.m + 1, i: 0 })
          case "+":
          case "=":
            return apply((s) => setDuration(s, sel, DURS[Math.max(0, DURS.indexOf(beatAt(s, sel)!.d) - 1)]))
          case "-":
          case "_":
            return apply((s) => setDuration(s, sel, DURS[Math.min(DURS.length - 1, DURS.indexOf(beatAt(s, sel)!.d) + 1)]))
          case ".":
            return apply(toggleBeatFlag(song, sel, "dot"))
          case "/":
            return apply(toggleTech(song, sel, "s"))
          case "~":
            return apply(toggleNoteFlag(song, sel, "v"))
          case " ":
            return playFromCursor()
        }
        // técnica sem nota: avisa em vez de não fazer nada
        if (lower.length === 1 && "hpsbrxnvtl".includes(lower) && !noteAt(song, sel)) {
          toast("Digite a casa antes de pôr a técnica.")
          return true
        }
        switch (lower) {
          case "h":
            return apply(toggleTech(song, sel, "h"))
          case "p":
            return apply(toggleTech(song, sel, "p"))
          case "s":
            return apply(toggleTech(song, sel, "s"))
          case "b":
            return apply(noteAt(song, sel)?.t === "b" ? cycleBend(song, sel) : toggleTech(song, sel, "b"))
          case "r":
            return apply(noteAt(song, sel)?.t === "br" ? cycleBend(song, sel) : toggleTech(song, sel, "br"))
          case "x":
            return apply(toggleTech(song, sel, "x"))
          case "n":
            return apply(toggleTech(song, sel, "hn"))
          case "t":
            return apply(toggleTech(song, sel, "t"))
          case "v":
            return apply(toggleNoteFlag(song, sel, "v"))
          case "l":
            return apply(toggleNoteFlag(song, sel, "tie"))
          case "m":
            return apply(toggleBeatFlag(song, sel, "pm"))
          case "d":
            return apply(setStroke(song, sel, "d"))
          case "u":
            return apply(setStroke(song, sel, "u"))
          case "c":
            chordRef.current?.focus()
            return true
          case "w":
            lyricRef.current?.focus()
            return true
        }
        return false
      })()
      if (handled !== false) e.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [song, sel, range, beat, apply, go, ed, copy, paste, typeDigit, playFromCursor])

  const importPart = async (r: ImportResult) => {
    const after = sel.m
    apply((s) => pasteMeasures(s, after, r.measures))
    setImporting(false)
    r.warnings.forEach((w) => toast(w))
    go({ m: after + 1, i: 0, s: sel.s })
    setRange({ from: after + 1, to: after + r.measures.length })
  }

  const onBeatPointer = useCallback(
    (pos: Selection, e: React.PointerEvent) => {
      go(pos, e.shiftKey)
      if (player.isPlaying()) player.stop()
    },
    [go, player]
  )

  const ts = timeSigs(song)[sel.m]

  return (
    <Page width="studio" density="tight">
      <PlayerHeader
        back={{ href: `/repertorio/${song.id}`, label: "Tocar esta música" }}
        title={song.title}
        goal={`${song.artist ? `${song.artist} · ` : ""}${tuningName(song.tuning)}${song.capo ? ` · capotraste ${song.capo}` : ""} · ${song.bpm} BPM`}
        actions={<SaveBadge state={ed.save} error={ed.saveError} onRetry={() => void ed.flush()} />}
      />

      <StudioGrid
        stage={
          <>
            <Toolbar>
              <ToolGroup label="Histórico">
                <Tool name="Desfazer" keys={["Ctrl", "Z"]} onClick={ed.undo} disabled={!ed.canUndo}>
                  <Undo2Icon />
                </Tool>
                <Tool name="Refazer" keys={["Ctrl", "Y"]} onClick={ed.redo} disabled={!ed.canRedo}>
                  <Redo2Icon />
                </Tool>
              </ToolGroup>
              <ToolGroup label="Figura">
                {DURS.map((d) => (
                  <Tool
                    key={d}
                    name={DUR_NAMES[d]}
                    keys={["+", "−"]}
                    active={beat?.d === d}
                    onClick={() => apply((s) => setDuration(s, sel, d))}
                    text
                  >
                    {d === 1 ? "1" : `1/${d}`}
                  </Tool>
                ))}
                <Tool name="Ponto (1,5×)" keys={["."]} active={Boolean(beat?.dot)} onClick={() => apply(toggleBeatFlag(song, sel, "dot"))} text>
                  •
                </Tool>
                <Tool
                  name="Tercina"
                  active={beat?.tup === 3}
                  onClick={() => apply(setTuplet(song, sel, 3 as Tuplet))}
                  text
                >
                  3
                </Tool>
              </ToolGroup>
              <ToolGroup label="Técnica">
                {TECH_TOOLS.map((t) => (
                  <Tool
                    key={t.tech}
                    name={t.name}
                    keys={[t.key]}
                    active={noteAt(song, sel)?.t === t.tech}
                    disabled={!noteAt(song, sel)}
                    onClick={() => apply(toggleTech(song, sel, t.tech))}
                    text
                  >
                    {t.label}
                  </Tool>
                ))}
                <Tool name="Vibrato" keys={["V"]} active={Boolean(noteAt(song, sel)?.v)} disabled={!noteAt(song, sel)} onClick={() => apply(toggleNoteFlag(song, sel, "v"))} text>
                  ~
                </Tool>
                <Tool name="Ligadura (continua a nota anterior)" keys={["L"]} active={Boolean(noteAt(song, sel)?.tie)} disabled={!noteAt(song, sel)} onClick={() => apply(toggleNoteFlag(song, sel, "tie"))} text>
                  ( )
                </Tool>
              </ToolGroup>
              <ToolGroup label="Mão direita">
                <Tool name="Palm mute" keys={["M"]} active={Boolean(beat?.pm)} onClick={() => apply(toggleBeatFlag(song, sel, "pm"))} text>
                  PM
                </Tool>
                <Tool name="Palhetada para baixo" keys={["D"]} active={beat?.st === "d"} onClick={() => apply(setStroke(song, sel, "d"))}>
                  <ArrowDownIcon />
                </Tool>
                <Tool name="Palhetada para cima" keys={["U"]} active={beat?.st === "u"} onClick={() => apply(setStroke(song, sel, "u"))}>
                  <ArrowUpIcon />
                </Tool>
                <Tool name="Deixar soar" active={Boolean(beat?.lr)} onClick={() => apply(toggleBeatFlag(song, sel, "lr"))} text>
                  LR
                </Tool>
              </ToolGroup>
              <ToolGroup label="Compassos">
                <Tool name="Novo compasso depois deste" keys={["Enter"]} onClick={() => (apply(insertMeasure(song, sel.m + 1, beat?.d ?? 8)), go({ ...sel, m: sel.m + 1, i: 0 }))}>
                  <PlusIcon />
                </Tool>
                <Tool name="Copiar compassos" keys={["Ctrl", "C"]} onClick={() => copy(false)}>
                  <CopyIcon />
                </Tool>
                <Tool name="Colar depois" keys={["Ctrl", "V"]} onClick={paste}>
                  <ClipboardPasteIcon />
                </Tool>
                <Tool
                  name={range ? "Apagar compassos selecionados" : "Apagar este compasso"}
                  onClick={() => {
                    const r = range ?? { from: sel.m, to: sel.m }
                    apply((s) => deleteMeasures(s, r.from, r.to))
                    go({ ...sel, m: Math.max(0, r.from - 1), i: 0 })
                  }}
                >
                  <Trash2Icon />
                </Tool>
                <Tool name="Importar um trecho aqui" onClick={() => setImporting(true)}>
                  <FileDownIcon />
                </Tool>
              </ToolGroup>
              <div className="ml-auto">
                <Button variant={playing ? "secondary" : "default"} onClick={playFromCursor}>
                  {playing ? <SquareIcon className="fill-current" data-icon="inline-start" /> : <PlayIcon className="fill-current" data-icon="inline-start" />}
                  {playing ? "Parar" : "Ouvir daqui"}
                </Button>
              </div>
            </Toolbar>

            <TabSheet
              song={song}
              labels={labels}
              selection={playing ? null : sel}
              range={range}
              getPositionQ={playing ? getPositionQ : undefined}
              playing={playing}
              showStates
              onBeatPointer={onBeatPointer}
            />
            <KeyLegend />
          </>
        }
        console={
          <>
            <BeatInspector song={song} sel={sel} apply={apply} chordRef={chordRef} lyricRef={lyricRef} />
            <MeasureInspector song={song} sel={sel} range={range} apply={apply} />
            <SongInfo song={song} apply={apply} />
            <p className="px-1 text-xs text-muted-foreground">
              Compasso {sel.m + 1} em {ts[0]}/{ts[1]} · {song.measures.length} compassos
            </p>
          </>
        }
      />
      <ImportDialog open={importing} purpose="trecho" onClose={() => setImporting(false)} onImport={importPart} />
    </Page>
  )
}

function SaveBadge({ state, error, onRetry }: { state: string; error: string | null; onRetry: () => void }) {
  if (state === "erro")
    return (
      <Button variant="destructive" onClick={onRetry} title={error ?? undefined}>
        <CloudAlertIcon data-icon="inline-start" />
        Não salvou. Tentar de novo
      </Button>
    )
  return (
    <span aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground">
      {state === "salvo" ? (
        <CheckIcon className="size-4 text-in-tune" aria-hidden />
      ) : (
        <LoaderCircleIcon className="size-4 animate-spin" aria-hidden />
      )}
      {state === "salvo" ? "Tudo salvo" : "Salvando…"}
    </span>
  )
}

function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div
      role="toolbar"
      aria-label="Ferramentas da tablatura"
      className="sticky top-2 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-border bg-rail/94 p-2 shadow-lift backdrop-blur-md"
    >
      {children}
    </div>
  )
}

function ToolGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-0.5">
      {children}
    </div>
  )
}

function Tool({
  name,
  keys,
  active,
  disabled,
  onClick,
  children,
  text,
}: {
  name: string
  keys?: string[]
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
  text?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size={text ? "sm" : "icon-sm"}
          aria-label={name}
          aria-pressed={active}
          disabled={disabled}
          // não rouba o foco: o teclado continua no editor
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClick}
          className={cn(
            text && "min-w-9 px-2 font-semibold tabular-nums",
            active && "bg-primary/16 text-primary hover:bg-primary/22 hover:text-primary"
          )}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {name}
        {keys?.map((k) => (
          <Kbd key={k} className="ml-1">
            {k}
          </Kbd>
        ))}
      </TooltipContent>
    </Tooltip>
  )
}

function KeyLegend() {
  const item = (keys: string[], text: string) => (
    <span className="flex items-center gap-1.5">
      {keys.map((k) => (
        <Kbd key={k}>{k}</Kbd>
      ))}
      {text}
    </span>
  )
  return (
    <section aria-label="Atalhos do editor" className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-rail/60 p-5 text-sm text-muted-foreground">
      <h2 className="font-display text-xl font-bold text-foreground/90">Escrever pelo teclado</h2>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {item(["0–9"], "casa (dois dígitos seguidos: 12)")}
        {item(["←", "→"], "tempo (→ no fim completa e cria compasso)")}
        {item(["↑", "↓"], "corda")}
        {item(["+", "−"], "figura mais longa / curta")}
        {item(["."], "ponto")}
        {item(["Del"], "apagar nota")}
        {item(["Enter"], "novo compasso")}
        {item(["Shift", "←→"], "selecionar compassos")}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {item(["H", "P", "S"], "hammer, pull, slide")}
        {item(["B", "R"], "bend, bend e volta")}
        {item(["V"], "vibrato")}
        {item(["X"], "nota morta")}
        {item(["N"], "harmônico")}
        {item(["L"], "ligadura")}
        {item(["M"], "palm mute")}
        {item(["D", "U"], "palhetada ↓ ↑")}
        {item(["C"], "acorde")}
        {item(["W"], "letra")}
        {item(["Espaço"], "ouvir daqui")}
      </div>
    </section>
  )
}
