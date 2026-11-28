import { useState } from "react"
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router"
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

import {
  Page,
  PageHeader,
  Panel,
  SectionHeader,
} from "@/components/layout/Page"
import { ChordCard } from "@/components/chord/ChordCard"
import { Stepper } from "@/components/Stepper"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Segmented } from "@/components/ui/segmented"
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
const DEFAULT_PATTERN: Record<Meter, PatternId> = {
  "4/4": "seminimas",
  "3/4": "valsa",
  "6/8": "balada-68",
}

/** /progressoes/nova (opcionalmente ?base=<id> para copiar) e /progressoes/:id/editar */
export function ProgressionEditor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const editing = useProgression(id)
  const base = useProgression(
    id ? undefined : (params.get("base") ?? undefined)
  )
  const [newId] = useState(newProgressionId)

  if (editing.loading || base.loading)
    return <p className="p-10 text-muted-foreground">Carregando…</p>
  if (id && editing.progression?.collection !== "minhas")
    return <Navigate to="/progressoes?aba=minhas" replace />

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

  return (
    <EditorForm
      key={initial.id}
      initial={initial}
      isNew={!editing.progression}
    />
  )
}

function EditorForm({ initial, isNew }: { initial: Draft; isNew: boolean }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft>(initial)
  const [picking, setPicking] = useState<{
    measure: number
    slot: number
  } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tried, setTried] = useState(false)

  const update = (patch: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...patch }))
  const setMeasures = (fn: (m: (string | null)[][]) => (string | null)[][]) =>
    setDraft((d) => ({ ...d, measures: fn(d.measures.map((m) => [...m])) }))

  const invalidChord = (chordId: string | null) => {
    if (!chordId) return false
    const chord = findChord(chordId)
    return !chord || !isPlayableIn(chord, draft.tuning)
  }

  const problems: string[] = []
  if (!draft.title.trim()) problems.push("Dê um nome para a progressão.")
  if (draft.measures.some((m) => m.some((c) => c === null)))
    problems.push("Escolha um acorde para cada espaço dos compassos.")
  if (draft.measures.some((m) => m.some(invalidChord))) {
    problems.push(
      `Há acordes que não funcionam em ${TUNING_LABEL[draft.tuning]} (marcados em vermelho). Troque-os.`
    )
  }

  const pattern = getPattern(draft.patternId)
  const beats = METERS[draft.meter].beatsPerBar
  const previewSteps = measureSteps(
    pattern,
    buildTimeline([["x"]], beats).events,
    beats
  )
  const setMeter = (meter: Meter) =>
    update({
      meter,
      patternId:
        getPattern(draft.patternId).meter === undefined
          ? draft.patternId
          : DEFAULT_PATTERN[meter],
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
    <Page>
      <div className="flex flex-col gap-4">
        <Link
          to={isNew ? "/progressoes?aba=minhas" : `/progressoes/${draft.id}`}
          className="flex w-fit items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeftIcon className="size-4" aria-hidden />
          {isNew ? "Minhas progressões" : "Voltar sem salvar"}
        </Link>
        <PageHeader
          title={isNew ? "Nova progressão" : "Editar progressão"}
          description="Escolha a afinação, a levada e os acordes de cada compasso. Com dois acordes no mesmo compasso, cada um dura dois tempos."
        />
      </div>

      {/* dados gerais */}
      <Panel
        pad="lg"
        aria-label="Dados da progressão"
        className="grid gap-x-10 gap-y-7 md:grid-cols-2 2xl:grid-cols-3"
      >
        <div className="flex flex-col gap-2 md:col-span-2 2xl:col-span-3">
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
          <Segmented
            aria-labelledby="tuning-label"
            value={draft.tuning}
            onValueChange={(v) => update({ tuning: v as ChordTuning })}
            options={[
              { value: "padrao", label: "Padrão (E A D G B E)" },
              { value: "drop-d", label: "Drop D (D A D G B E)" },
            ]}
          />
          <p className="text-xs text-muted-foreground">
            Na hora de praticar você escolhe a afinação da guitarra (meio tom
            abaixo, Drop C…) e o app adapta os acordes.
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
          <Segmented
            aria-labelledby="meter-label"
            value={draft.meter}
            onValueChange={(v) => setMeter(v as Meter)}
            itemClassName="min-w-14 font-display text-lg font-bold"
            options={METER_ORDER.map((m) => ({
              value: m,
              label: m,
              title: METERS[m].hint,
            }))}
          />
          <p className="text-sm text-muted-foreground">
            {METERS[draft.meter].hint}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label id="tone-label">Som da guitarra</Label>
          <Segmented
            aria-labelledby="tone-label"
            value={draft.tone ?? "auto"}
            onValueChange={(v) =>
              update({ tone: v === "auto" ? undefined : (v as Tone) })
            }
            options={[
              { value: "auto", label: "Automático" },
              { value: "limpo", label: "Limpo" },
              { value: "drive", label: "Com drive" },
            ]}
          />
          <p className="text-sm text-muted-foreground">
            Automático: power chords com distorção, o resto limpo.
          </p>
        </div>

        <div className="flex flex-col gap-3 md:col-span-2 2xl:col-span-3">
          <Label htmlFor="pattern">Levada</Label>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Select
              value={draft.patternId}
              onValueChange={(v) => update({ patternId: v as PatternId })}
            >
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
            <p className="text-sm text-muted-foreground">
              {pattern.description}
            </p>
          </div>
          <div className="max-w-2xl">
            <PatternRow
              steps={previewSteps}
              subdivision={pattern.subdivision}
              meter={draft.meter}
            />
          </div>
        </div>
      </Panel>

      {/* compassos */}
      <section aria-labelledby="measures-title" className="flex flex-col gap-4">
        <SectionHeader
          id="measures-title"
          title="Compassos"
          actions={
            <p className="text-sm text-muted-foreground tabular-nums">
              {draft.measures.length}{" "}
              {draft.measures.length === 1 ? "compasso" : "compassos"} de{" "}
              {METERS[draft.meter].label}
            </p>
          }
        />

        <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-4">
          {draft.measures.map((measure, m) => (
            <li
              key={m}
              className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-surface-2/80 p-4 shadow-panel"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xl font-bold">
                  Compasso {m + 1}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-pressed={measure.length === 2}
                  onClick={() =>
                    setMeasures((all) => {
                      all[m] =
                        measure.length === 2 ? [measure[0]] : [measure[0], null]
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
                    invalid={
                      invalidChord(chordId) || (tried && chordId === null)
                    }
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
                  onClick={() =>
                    setMeasures((all) => [
                      ...all.slice(0, m + 1),
                      [...measure],
                      ...all.slice(m + 1),
                    ])
                  }
                >
                  <CopyPlusIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover compasso ${m + 1}`}
                  disabled={draft.measures.length === 1}
                  onClick={() =>
                    setMeasures((all) => all.filter((_, i) => i !== m))
                  }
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

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 md:bottom-4">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-rail/92 p-3 shadow-lift backdrop-blur-md">
          <Button
            size="lg"
            className="h-12 rounded-full px-6 text-base"
            disabled={saving}
            onClick={() => void save()}
          >
            <SaveIcon data-icon="inline-start" />
            {saving ? "Salvando…" : "Salvar progressão"}
          </Button>
          <Button
            size="lg"
            variant="ghost"
            className="h-12 px-5 text-base"
            asChild
          >
            <Link
              to={
                isNew ? "/progressoes?aba=minhas" : `/progressoes/${draft.id}`
              }
            >
              Cancelar
            </Link>
          </Button>
          <p className="ml-auto hidden text-sm text-muted-foreground sm:block">
            Salva em dados/minhas-progressoes.json
          </p>
        </div>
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
    </Page>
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
      aria-label={
        chord
          ? `${label}: ${chord.symbol}. Trocar acorde`
          : `${label}: escolher acorde`
      }
      className={cn(
        "flex min-h-40 flex-col items-center justify-center gap-1 rounded-xl transition-[border-color,color,transform] duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
        wide && "col-span-2",
        !chord &&
          "border-2 border-dashed border-border text-muted-foreground hover:border-primary/60 hover:text-foreground",
        invalid && "ring-2 ring-destructive"
      )}
    >
      {chord ? (
        <ChordCard
          chord={chord}
          size="sm"
          showName={false}
          className={cn("w-full", wide && "max-w-32")}
        />
      ) : (
        <>
          <PlusIcon className="size-5" aria-hidden />
          <span className="text-sm">Escolher acorde</span>
        </>
      )}
    </button>
  )
}
