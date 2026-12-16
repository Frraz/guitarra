import { useId, useState, type ReactNode } from "react"
import { WandSparklesIcon } from "lucide-react"

import { ConsoleGroup } from "@/components/practice/PlayerLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { findChord } from "@/features/chords/catalog"
import { patternsForMeter, type Meter } from "@/features/progressions/patterns"
import { ChordPicker } from "@/features/progressions/ChordPicker"

import { measureCapacity, measureFill, measureState, timeSigs, type Song, type TimeSig } from "../model"
import { chordTuningOf, findTuning, TUNINGS, tuningMidi } from "../tunings"
import type { Selection } from "../view/TabSheet"
import {
  beatAt,
  noteAt,
  replaceMeasureBeats,
  setBeatText,
  setFret,
  setMeasureBpm,
  setMeasureTs,
  setSection,
  strumMeasure,
} from "./ops"

/** Campo de texto que só grava ao sair (ou Enter), para não encher o desfazer. */
function CommitInput({
  id,
  value,
  onCommit,
  placeholder,
  maxLength = 60,
  inputRef,
}: {
  id: string
  value: string
  onCommit: (v: string) => void
  placeholder?: string
  maxLength?: number
  inputRef?: React.Ref<HTMLInputElement>
}) {
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  if (seen !== value) {
    setSeen(value)
    setDraft(value)
  }
  return (
    <Input
      id={id}
      ref={inputRef}
      value={draft}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== value && onCommit(draft)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          if (draft !== value) onCommit(draft)
          ;(e.target as HTMLInputElement).blur()
        } else if (e.key === "Escape") {
          setDraft(value)
          ;(e.target as HTMLInputElement).blur()
        }
      }}
      className="h-9"
    />
  )
}

function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3">
      <Label htmlFor={htmlFor} className="text-sm text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}

const TS_OPTIONS = ["4/4", "3/4", "2/4", "6/8", "12/8", "5/4", "7/8"]
const tsKey = (ts: TimeSig) => `${ts[0]}/${ts[1]}`
const parseTs = (v: string): TimeSig => v.split("/").map(Number) as TimeSig

export function BeatInspector({
  song,
  sel,
  apply,
  chordRef,
  lyricRef,
}: {
  song: Song
  sel: Selection
  apply: (fn: (s: Song) => Song) => void
  chordRef: React.Ref<HTMLInputElement>
  lyricRef: React.Ref<HTMLInputElement>
}) {
  const beat = beatAt(song, sel)
  const note = noteAt(song, sel)
  const ids = { chord: useId(), lyric: useId(), text: useId() }
  if (!beat) return null
  return (
    <ConsoleGroup title={`Tempo ${sel.i + 1} · ${6 - sel.s}ª corda`}>
      <div className="flex flex-col gap-2">
        <span className="text-sm text-muted-foreground">Casa {note ? <strong className="text-foreground">{note.f}</strong> : "(vazia)"}</span>
        {/* teclado de casas para mouse e toque */}
        <div className="grid grid-cols-9 gap-1" role="group" aria-label="Casa">
          {Array.from({ length: 25 }, (_, f) => (
            <button
              key={f}
              type="button"
              onClick={() => apply((s) => setFret(s, sel, f))}
              className={cn(
                "h-8 rounded-md border text-sm font-semibold tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                note?.f === f ? "border-primary bg-primary text-primary-foreground" : "border-border/70 bg-surface-2/70 hover:bg-surface-3"
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <Row label="Acorde" htmlFor={ids.chord}>
        <CommitInput
          id={ids.chord}
          inputRef={chordRef}
          value={beat.ch ?? ""}
          placeholder="Ex.: Em, F#5, D/F#"
          onCommit={(v) => apply((s) => setBeatText(s, sel, "ch", v, findChord(v)?.id))}
        />
      </Row>
      <Row label="Letra" htmlFor={ids.lyric}>
        <CommitInput id={ids.lyric} inputRef={lyricRef} value={beat.ly ?? ""} placeholder="Sílaba ou palavra" onCommit={(v) => apply((s) => setBeatText(s, sel, "ly", v))} />
      </Row>
      <Row label="Texto" htmlFor={ids.text}>
        <CommitInput id={ids.text} value={beat.tx ?? ""} placeholder="Ex.: Riff A, x2" onCommit={(v) => apply((s) => setBeatText(s, sel, "tx", v))} />
      </Row>
    </ConsoleGroup>
  )
}

export function MeasureInspector({
  song,
  sel,
  range,
  apply,
}: {
  song: Song
  sel: Selection
  range: { from: number; to: number } | null
  apply: (fn: (s: Song) => Song) => void
}) {
  const m = sel.m
  const measure = song.measures[m]
  const ts = timeSigs(song)[m]
  const state = measureState(measure, ts)
  const ids = { sec: useId(), ts: useId(), bpm: useId(), pattern: useId() }
  const [picking, setPicking] = useState(false)
  const [chordId, setChordId] = useState<string | null>(null)
  const meter: Meter | null = ["4/4", "3/4", "6/8"].includes(tsKey(ts)) ? (tsKey(ts) as Meter) : null
  const patterns = meter ? patternsForMeter(meter) : []
  const [patternId, setPatternId] = useState("colcheias")
  const pattern = patterns.find((p) => p.id === patternId) ?? patterns[0]
  const targets = range ?? { from: m, to: m }
  const chord = chordId ? findChord(chordId) : undefined

  const fill = () => {
    if (!chord || !pattern) return
    apply((s) => {
      let next = s
      const sigs = timeSigs(s)
      for (let k = targets.from; k <= targets.to; k++) next = replaceMeasureBeats(next, k, strumMeasure(chord, pattern, sigs[k]).beats)
      return next
    })
  }

  const missing = measureCapacity(ts) - measureFill(measure)

  return (
    <ConsoleGroup title={`Compasso ${m + 1}`}>
      {state !== "ok" && (
        <p className={cn("rounded-lg px-3 py-2 text-sm", state === "long" ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground")}>
          {state === "long"
            ? `Passou do compasso em ${formatQ(-missing)}. Encurte uma figura ou mude a fórmula.`
            : `Falta ${formatQ(missing)} para fechar o compasso. Siga com → que ele completa.`}
        </p>
      )}
      <Row label="Seção" htmlFor={ids.sec}>
        <CommitInput
          id={ids.sec}
          value={measure.sec ?? ""}
          placeholder="Intro, Verso, Solo…"
          maxLength={40}
          onCommit={(v) => apply((s) => setSection(s, m, v))}
        />
      </Row>
      <Row label="Fórmula" htmlFor={ids.ts}>
        <Select value={tsKey(ts)} onValueChange={(v) => apply((s) => setMeasureTs(s, m, parseTs(v)))}>
          <SelectTrigger id={ids.ts} className="h-9! w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {TS_OPTIONS.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Row>
      <Row label="Andamento" htmlFor={ids.bpm}>
        <CommitInput
          id={ids.bpm}
          value={m === 0 ? String(song.bpm) : measure.bpm ? String(measure.bpm) : ""}
          placeholder="mantém o anterior"
          maxLength={3}
          onCommit={(v) => {
            const n = Math.round(Number(v))
            apply((s) => setMeasureBpm(s, m, Number.isFinite(n) && n >= 20 && n <= 400 ? n : null))
          }}
        />
      </Row>

      <div className="flex flex-col gap-3 border-t border-border/50 pt-4">
        <div className="flex items-start gap-3">
          <WandSparklesIcon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">Acorde com levada</span>
            <span className="text-xs leading-relaxed text-muted-foreground">
              Escreve {targets.from === targets.to ? "o compasso" : `os compassos ${targets.from + 1}–${targets.to + 1}`} inteiro
              com o acorde e a batida, nota por nota.
            </span>
          </div>
        </div>
        {meter ? (
          <>
            <Button variant="outline" onClick={() => setPicking(true)} className="justify-start">
              {chord ? `Acorde: ${chord.symbol} (${chord.position ?? chord.name})` : "Escolher acorde"}
            </Button>
            <Select value={pattern?.id} onValueChange={setPatternId}>
              <SelectTrigger id={ids.pattern} aria-label="Levada" className="h-9! w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-80">
                <SelectGroup>
                  <SelectLabel>Levadas em {meter}</SelectLabel>
                  {patterns.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button onClick={fill} disabled={!chord || !pattern}>
              Escrever {targets.from === targets.to ? "compasso" : `${targets.to - targets.from + 1} compassos`}
            </Button>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">Disponível em 4/4, 3/4 e 6/8.</p>
        )}
      </div>
      <ChordPicker
        open={picking}
        title={`Compasso ${m + 1}`}
        tuning={chordTuningOf(song.tuning)}
        current={chordId}
        onPick={(id) => {
          setChordId(id)
          setPicking(false)
        }}
        onClose={() => setPicking(false)}
      />
    </ConsoleGroup>
  )
}

function formatQ(q: number) {
  const names: [number, string][] = [
    [4, "uma semibreve"],
    [2, "uma mínima"],
    [1, "um tempo"],
    [0.5, "uma colcheia"],
    [0.25, "uma semicolcheia"],
  ]
  const exact = names.find(([v]) => Math.abs(v - q) < 1e-6)
  if (exact) return exact[1]
  return `${Math.round(q * 100) / 100} tempo${q === 1 ? "" : "s"}`
}

export function SongInfo({ song, apply }: { song: Song; apply: (fn: (s: Song) => Song) => void }) {
  const ids = { title: useId(), artist: useId(), tuning: useId(), capo: useId(), notes: useId() }
  const tuning = findTuning(song.tuning)
  const [notes, setNotes] = useState(song.notes ?? "")
  const [seenNotes, setSeenNotes] = useState(song.notes ?? "")
  if (seenNotes !== (song.notes ?? "")) {
    setSeenNotes(song.notes ?? "")
    setNotes(song.notes ?? "")
  }
  return (
    <ConsoleGroup title="Música">
      <Row label="Nome" htmlFor={ids.title}>
        <CommitInput id={ids.title} value={song.title} maxLength={120} onCommit={(v) => v.trim() && apply((s) => ({ ...s, title: v.trim() }))} />
      </Row>
      <Row label="Artista" htmlFor={ids.artist}>
        <CommitInput id={ids.artist} value={song.artist ?? ""} maxLength={120} onCommit={(v) => apply((s) => ({ ...s, artist: v.trim() || undefined }))} />
      </Row>
      <Row label="Afinação" htmlFor={ids.tuning}>
        <Select
          value={tuning?.id ?? "outra"}
          onValueChange={(v) => {
            const t = TUNINGS.find((x) => x.id === v)
            if (t) apply((s) => ({ ...s, tuning: tuningMidi(t) }))
          }}
        >
          <SelectTrigger id={ids.tuning} className="h-9! w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" className="max-h-80">
            {!tuning && (
              <SelectItem value="outra" disabled>
                Personalizada
              </SelectItem>
            )}
            {TUNINGS.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Row>
      <Row label="Capotraste" htmlFor={ids.capo}>
        <CommitInput
          id={ids.capo}
          value={String(song.capo)}
          maxLength={2}
          onCommit={(v) => apply((s) => ({ ...s, capo: Math.max(0, Math.min(12, Math.round(Number(v)) || 0)) }))}
        />
      </Row>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.notes} className="text-sm text-muted-foreground">
          Anotações
        </Label>
        <textarea
          id={ids.notes}
          value={notes}
          maxLength={4000}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => notes !== (song.notes ?? "") && apply((s) => ({ ...s, notes: notes.trim() || undefined }))}
          placeholder="Dicas, dedilhado, onde a versão é diferente…"
          className="min-h-24 w-full rounded-lg border border-input bg-input/30 p-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>
    </ConsoleGroup>
  )
}
