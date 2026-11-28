import { useState } from "react"
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  Columns2Icon,
  CopyPlusIcon,
  PlusIcon,
  SaveIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react"

import { PageHeader } from "@/components/layout/AppShell"
import { ChordCard } from "@/components/chord/ChordCard"
import { Stepper } from "@/components/Stepper"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { findChord, isPlayableIn } from "@/features/chords/catalog"
import type { ChordTuning } from "@/features/chords/chords"
import { BPM_MAX, BPM_MIN } from "@/stores/settings"

import { ChordPicker, TUNING_LABEL } from "./ChordPicker"
import { useProgression } from "./library"
import { newProgressionId, saveMyProgression } from "./my-progressions"
import {
  getPattern,
  measureSteps,
  METER_ORDER,
  meterOf,
  METERS,
  patternsForMeter,
  type Meter,
  type PatternId,
} from "./patterns"
import { PatternRow } from "./PatternRow"
import type { Progression, Tone } from "./progressions"
import { buildTimeline } from "./timeline"
import { LIMITS } from "./validation"

function swap<T>(list: T[], i: number, j: number): T[] {
  const copy = [...list]
  ;[copy[i], copy[j]] = [copy[j], copy[i]]
  return copy
}

type Draft = {
  id: string
  title: string
  tuning: ChordTuning
  patternId: PatternId
  meter: Meter
  tone?: Tone
  bpm: { start: number; goal: number }
  measures: (string | null)[][]
}

/** levada sugerida ao trocar de compasso */
const DEFAULT_PATTERN: Record<Meter, PatternId> = { "4/4": "seminimas", "3/4": "valsa", "6/8": "balada-68" }

/** /progressoes/nova (opcionalmente ?base=<id> para copiar) e /progressoes/:id/editar */
export function ProgressionEditor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const editing = useProgression(id)
  const base = useProgression(id ? undefined : (params.get("base") ?? undefined))
  const [newId] = useState(newProgressionId)

  if (editing.loading || base.loading) return <p className="p-10 text-muted-foreground">Carregando…</p>
  if (id && editing.progression?.collection !== "minhas") return <Navigate to="/progressoes?aba=minhas" replace />

  let initial: Draft
  if (editing.progression) {
    const p = editing.progression
    initial = {
      id: p.id,
      title: p.title,
      tuning: p.tuning,
      patternId: p.patternId,
      meter: meterOf(p),
      tone: p.tone,
      bpm: p.bpm,
      measures: p.measures,
    }
  } else if (base.progression) {
    const p = base.progression
    const name = p.collection === "pdf" ? `Progressão ${p.id}` : p.title
    initial = {
      id: newId,
      title: `${name} (cópia)`,
      tuning: p.tuning,
      patternId: p.patternId,
      meter: meterOf(p),
      tone: p.tone,
      bpm: p.bpm,
      measures: p.measures,
    }
  } else {
    initial = {
      id: newId,
      title: "",
      tuning: "padrao",
      patternId: "seminimas",
      meter: "4/4",
      bpm: { start: 60, goal: 100 },
      measures: [[null], [null], [null], [null]],
    }
  }

  return <EditorForm key={initial.id} initial={initial} isNew={!editing.progression} />
}

function EditorForm({ initial, isNew }: { initial: Draft; isNew: boolean }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft>(initial)
  const [picking, setPicking] = useState<{ measure: number; slot: number } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tried, setTried] = useState(false)

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))
  const setMeasures = (fn: (m: (string | null)[][]) => (string | null)[][]) =>
    setDraft((d) => ({ ...d, measures: fn(d.measures.map((m) => [...m])) }))

  const invalidChord = (chordId: string | null) => {
    if (!chordId) return false
    const chord = findChord(chordId)
    return !chord || !isPlayableIn(chord, draft.tuning)
  }

  const problems: string[] = []
  if (!draft.title.trim()) problems.push("Dê um nome para a progressão.")
  if (draft.measures.some((m) => m.some((c) => c === null))) problems.push("Escolha um acorde para cada espaço dos compassos.")
  if (draft.measures.some((m) => m.some(invalidChord))) {
    problems.push(`Há acordes que não funcionam em ${TUNING_LABEL[draft.tuning]} (marcados em vermelho). Troque-os.`)
  }

  const pattern = getPattern(draft.patternId)
  const beats = METERS[draft.meter].beatsPerBar
  const previewSteps = measureSteps(pattern, buildTimeline([["x"]], beats).events, beats)
  const setMeter = (meter: Meter) =>
    update({
      meter,
      patternId: getPattern(draft.patternId).meter === undefined ? draft.patternId : DEFAULT_PATTERN[meter],
    })

  const save = async () => {
    setTried(true)
    if (problems.length) return
    setSaving(true)
    setError(null)
    const progression: Progression = {
      id: draft.id,
      title: draft.title.trim(),
      collection: "minhas",
      tuning: draft.tuning,
      patternId: draft.patternId,
      meter: draft.meter,
      tone: draft.tone,
      bpm: draft.bpm,
      measures: draft.measures as string[][],
    }
    try {
      await saveMyProgression(progression)
      navigate(`/progressoes/${progression.id}`, { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 md:px-10 md:py-12">
      <div className="flex flex-col gap-4">
        <Button variant="ghost" asChild className="w-fit text-muted-foreground">
          <Link to={isNew ? "/progressoes?aba=minhas" : `/progressoes/${draft.id}`}>
            <ArrowLeftIcon data-icon="inline-start" />
            {isNew ? "Minhas progressões" : "Voltar sem salvar"}
          </Link>
        </Button>
        <PageHeader
          title={isNew ? "Nova progressão" : "Editar progressão"}
          description="Escolha a afinação, a levada e os acordes de cada compasso. Com dois acordes no mesmo compasso, cada um dura dois tempos."
        />
      </div>

      {/* dados gerais */}
      <section aria-label="Dados da progressão" className="grid gap-6 rounded-3xl border border-border bg-card/60 p-5 md:grid-cols-2 md:p-7">
        <div className="flex flex-col gap-2 md:col-span-2">
          <Label htmlFor="title">Nome</Label>
          <Input
            id="title"
            value={draft.title}
            maxLength={LIMITS.title}
            placeholder="Ex.: Riff de aquecimento em Mi"
            aria-invalid={tried && !draft.title.trim()}
            onChange={(e) => update({ title: e.target.value })}
            className="h-11 max-w-xl text-base"
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label id="tuning-label">Afinação base</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="tuning-label"
            value={draft.tuning}
            onValueChange={(v) => v && update({ tuning: v as ChordTuning })}
          >
            <ToggleGroupItem value="padrao" className="h-10 px-4">Padrão (E A D G B E)</ToggleGroupItem>
            <ToggleGroupItem value="drop-d" className="h-10 px-4">Drop D (D A D G B E)</ToggleGroupItem>
          </ToggleGroup>
          <p className="text-xs text-muted-foreground">
            Na hora de praticar você escolhe a afinação da guitarra (meio tom abaixo, Drop C…) e o app adapta os acordes.
          </p>
        </div>

        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Stepper
            label="BPM inicial"
            value={draft.bpm.start}
            min={BPM_MIN}
            max={draft.bpm.goal}
            onChange={(v) => update({ bpm: { ...draft.bpm, start: v } })}
          />
          <Stepper
            label="Meta de BPM"
            value={draft.bpm.goal}
            min={draft.bpm.start}
            max={BPM_MAX}
            step={5}
            onChange={(v) => update({ bpm: { ...draft.bpm, goal: v } })}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label id="meter-label">Compasso</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="meter-label"
            value={draft.meter}
            onValueChange={(v) => v && setMeter(v as Meter)}
          >
            {METER_ORDER.map((m) => (
              <ToggleGroupItem key={m} value={m} className="h-10 px-4 tabular-nums" title={METERS[m].hint}>
                {m}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="text-sm text-muted-foreground">{METERS[draft.meter].hint}</p>
        </div>

        <div className="flex flex-col gap-2">
          <Label id="tone-label">Som da guitarra</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="tone-label"
            value={draft.tone ?? "auto"}
            onValueChange={(v) => v && update({ tone: v === "auto" ? undefined : (v as Tone) })}
          >
            <ToggleGroupItem value="auto" className="h-10 px-3">Automático</ToggleGroupItem>
            <ToggleGroupItem value="limpo" className="h-10 px-3">Limpo</ToggleGroupItem>
            <ToggleGroupItem value="drive" className="h-10 px-3">Com drive</ToggleGroupItem>
          </ToggleGroup>
          <p className="text-sm text-muted-foreground">Automático: power chords com distorção, o resto limpo.</p>
        </div>

        <div className="flex flex-col gap-3 md:col-span-2">
          <Label htmlFor="pattern">Levada</Label>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Select value={draft.patternId} onValueChange={(v) => update({ patternId: v as PatternId })}>
              <SelectTrigger id="pattern" className="h-10! min-w-60 text-base">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  {patternsForMeter(draft.meter).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">{pattern.description}</p>
          </div>
          <div className="max-w-xl">
            <PatternRow steps={previewSteps} subdivision={pattern.subdivision} meter={draft.meter} />
          </div>
        </div>
      </section>

      {/* compassos */}
      <section aria-labelledby="measures-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="measures-title" className="font-display text-3xl font-bold">
            Compassos
          </h2>
          <p className="text-sm text-muted-foreground">
            {draft.measures.length} {draft.measures.length === 1 ? "compasso" : "compassos"} de 4 tempos
          </p>
        </div>

        <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {draft.measures.map((measure, m) => (
            <li key={m} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xl font-bold">Compasso {m + 1}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-pressed={measure.length === 2}
                  onClick={() =>
                    setMeasures((all) => {
                      all[m] = measure.length === 2 ? [measure[0]] : [measure[0], null]
                      return all
                    })
                  }
                >
                  <Columns2Icon data-icon="inline-start" />
                  {measure.length === 2 ? "Juntar" : "Dividir"}
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {measure.map((chordId, slot) => (
                  <ChordSlot
                    key={slot}
                    chordId={chordId}
                    wide={measure.length === 1}
                    invalid={invalidChord(chordId) || (tried && chordId === null)}
                    label={`Compasso ${m + 1}${measure.length === 2 ? `, ${slot + 1}º acorde` : ""}`}
                    onClick={() => setPicking({ measure: m, slot })}
                  />
                ))}
              </div>

              <div className="mt-auto flex justify-between gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Mover compasso ${m + 1} para a esquerda`}
                  disabled={m === 0}
                  onClick={() => setMeasures((all) => swap(all, m, m - 1))}
                >
                  <ArrowLeftIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Mover compasso ${m + 1} para a direita`}
                  disabled={m === draft.measures.length - 1}
                  onClick={() => setMeasures((all) => swap(all, m, m + 1))}
                >
                  <ArrowRightIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Duplicar compasso ${m + 1}`}
                  disabled={draft.measures.length >= LIMITS.measures}
                  onClick={() => setMeasures((all) => [...all.slice(0, m + 1), [...measure], ...all.slice(m + 1)])}
                >
                  <CopyPlusIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover compasso ${m + 1}`}
                  disabled={draft.measures.length === 1}
                  onClick={() => setMeasures((all) => all.filter((_, i) => i !== m))}
                >
                  <Trash2Icon />
                </Button>
              </div>
            </li>
          ))}
          <li>
            <button
              type="button"
              disabled={draft.measures.length >= LIMITS.measures}
              onClick={() => setMeasures((all) => [...all, [null]])}
              className="flex h-full min-h-48 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border text-muted-foreground transition-colors outline-none hover:border-primary/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
            >
              <PlusIcon className="size-6" aria-hidden />
              Adicionar compasso
            </button>
          </li>
        </ol>
      </section>

      {tried && problems.length > 0 && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>Falta pouco para salvar</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>Não foi possível salvar</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap gap-3">
        <Button size="lg" className="h-12 px-6 text-base" disabled={saving} onClick={() => void save()}>
          <SaveIcon data-icon="inline-start" />
          {saving ? "Salvando…" : "Salvar progressão"}
        </Button>
        <Button size="lg" variant="outline" className="h-12 px-6 text-base" asChild>
          <Link to={isNew ? "/progressoes?aba=minhas" : `/progressoes/${draft.id}`}>Cancelar</Link>
        </Button>
      </div>

      {picking && (
        <ChordPicker
          open
          key={`${picking.measure}-${picking.slot}`}
          title={`Compasso ${picking.measure + 1}${draft.measures[picking.measure].length === 2 ? `, ${picking.slot + 1}º acorde` : ""}`}
          tuning={draft.tuning}
          current={draft.measures[picking.measure][picking.slot]}
          onClose={() => setPicking(null)}
          onPick={(chordId) => {
            setMeasures((all) => {
              all[picking.measure][picking.slot] = chordId
              return all
            })
            setPicking(null)
          }}
        />
      )}
    </div>
  )
}

function ChordSlot({
  chordId,
  wide,
  invalid,
  label,
  onClick,
}: {
  chordId: string | null
  wide: boolean
  invalid: boolean
  label: string
  onClick: () => void
}) {
  const chord = chordId ? findChord(chordId) : undefined
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={chord ? `${label}: ${chord.symbol}. Trocar acorde` : `${label}: escolher acorde`}
      className={cn(
        "flex min-h-40 flex-col items-center justify-center gap-1 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        wide && "col-span-2",
        !chord && "border-2 border-dashed border-border text-muted-foreground hover:border-primary/60 hover:text-foreground",
        invalid && "ring-2 ring-destructive"
      )}
    >
      {chord ? (
        <ChordCard chord={chord} size="sm" showName={false} className={cn("w-full", wide && "max-w-32")} />
      ) : (
        <>
          <PlusIcon className="size-5" aria-hidden />
          <span className="text-sm">Escolher acorde</span>
        </>
      )}
    </button>
  )
}
