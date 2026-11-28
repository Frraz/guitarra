import { useEffect } from "react"
import { Link, useSearchParams } from "react-router"
import { CheckCircle2Icon, PlusIcon, RotateCwIcon, TriangleAlertIcon } from "lucide-react"

import { PageHeader } from "@/components/layout/AppShell"
import { ChordCard } from "@/components/chord/ChordCard"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { progressionInTuning } from "@/features/chords/retune"
import { spellForKey } from "@/features/chords/transpose"
import { transposeKey } from "@/lib/music/harmony"
import { getTuning } from "@/features/tuner/tunings"
import { useSettings } from "@/stores/settings"
import { usePractice } from "@/stores/practice"
import { cn } from "@/lib/utils"

import { GuitarTuningSelect } from "./GuitarTuningSelect"
import { COLLECTION_NAMES } from "./library"
import { loadMyProgressions, useMyProgressions } from "./my-progressions"
import { getPattern, meterOf } from "./patterns"
import type { Chord } from "@/features/chords/chords"

import { measureSymbols, PDF_PROGRESSIONS, uniqueChords, type Collection, type Progression } from "./progressions"
import { StageBadge } from "@/components/practice/PracticeTools"

import { getTrack, tracksIn, type Level, type Track } from "./trilhas"
import { useTrackProgress } from "./use-track-progress"

const TAB_ORDER: Collection[] = ["trilha", "pdf", "minhas"]

export function ProgressionsPage() {
  const [params, setParams] = useSearchParams()
  const tab = TAB_ORDER.find((t) => t === params.get("aba")) ?? "trilha"
  const picked = getTrack(params.get("trilha"))
  const track = picked && picked.section === "progressoes" ? picked : tracksIn("progressoes")[0]
  const mine = useMyProgressions()

  useEffect(() => {
    void loadMyProgressions()
  }, [])

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 md:px-10 md:py-12">
      <PageHeader
        title="Progressões"
        description="Escolha uma progressão para praticar com o metrônomo, vendo onde vai cada dedo e ouvindo a levada."
        actions={
          <div className="flex flex-wrap items-end gap-3">
            <GuitarTuningSelect />
            <Button asChild className="h-10">
              <Link to="/progressoes/nova">
                <PlusIcon data-icon="inline-start" />
                Nova progressão
              </Link>
            </Button>
          </div>
        }
      />

      <Tabs
        value={tab}
        onValueChange={(v) => setParams(v === "trilha" ? { aba: v, trilha: track.id } : { aba: v }, { replace: true })}
        className="gap-8"
      >
        <TabsList variant="line" className="h-11 flex-wrap">
          {TAB_ORDER.map((t) => (
            <TabsTrigger key={t} value={t} className="px-3 text-base">
              {COLLECTION_NAMES[t]}
              {t === "minhas" && mine.items.length > 0 && (
                <span className="ml-1 text-sm text-muted-foreground tabular-nums">({mine.items.length})</span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="trilha" className="flex flex-col gap-12">
          <TrackPicker
            current={track.id}
            onPick={(id) => setParams({ aba: "trilha", trilha: id }, { replace: true })}
          />
          <p className="max-w-[68ch] text-base text-muted-foreground">
            {track.description} Escolha acima a afinação da sua guitarra: os exercícios se adaptam a ela.
          </p>
          {track.levels.map((level) => (
            <section key={level.level} aria-labelledby={`nivel-${track.id}-${level.level}`} className="flex flex-col gap-5">
              <LevelHeader level={level} id={`nivel-${track.id}-${level.level}`} />
              <ProgressionGrid progressions={track.progressions.filter((p) => p.level === level.level)} />
            </section>
          ))}
        </TabsContent>

        <TabsContent value="pdf" className="flex flex-col gap-6">
          <p className="max-w-[68ch] text-base text-muted-foreground">
            As 12 progressões do material, com acordes abertos. Toque cada acorde para baixo, uma vez por troca, e ouça a
            sonoridade.
          </p>
          <ProgressionGrid progressions={PDF_PROGRESSIONS} />
        </TabsContent>

        <TabsContent value="minhas" className="flex flex-col gap-6">
          {mine.status === "error" && (
            <Alert variant="destructive">
              <TriangleAlertIcon />
              <AlertTitle>Não deu para carregar suas progressões</AlertTitle>
              <AlertDescription className="flex flex-col items-start gap-2">
                {mine.error}
                <Button variant="outline" size="sm" onClick={() => void loadMyProgressions(true)}>
                  <RotateCwIcon data-icon="inline-start" />
                  Tentar de novo
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {mine.status === "ready" && mine.items.length === 0 && (
            <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed border-border p-8">
              <h2 className="font-display text-3xl font-bold">Nenhuma progressão sua ainda</h2>
              <p className="max-w-[60ch] text-muted-foreground">
                Monte a sua: escolha a afinação, a levada e os acordes de cada compasso. Ela fica salva no arquivo
                dados/minhas-progressoes.json, dentro da pasta do projeto.
              </p>
              <Button asChild>
                <Link to="/progressoes/nova">
                  <PlusIcon data-icon="inline-start" />
                  Nova progressão
                </Link>
              </Button>
            </div>
          )}
          {mine.items.length > 0 && <ProgressionGrid progressions={mine.items} />}
        </TabsContent>
      </Tabs>
    </div>
  )
}

/** Cabeçalho de um nível: número, estágio, título, objetivo e dicas. */
export function LevelHeader({ level, id }: { level: Level; id: string }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
      <div>
        <p className="flex flex-wrap items-center gap-3 font-display text-xl font-bold text-primary">
          Nível {level.level}
          <StageBadge stage={level.stage} className="font-sans" />
        </p>
        <h2 id={id} className="font-display text-4xl font-extrabold tracking-tight">
          {level.title}
        </h2>
        <p className="mt-2 text-muted-foreground">{level.goal}</p>
        <p className="mt-3 text-sm text-muted-foreground">
          No estilo de <span className="font-semibold text-foreground">{level.styleOf.join(", ")}</span>
        </p>
      </div>
      <ul className="flex flex-col gap-2 rounded-2xl border border-border bg-card/50 p-4 text-sm">
        {level.tips.map((tip) => (
          <li key={tip} className="flex gap-2.5">
            <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
            <span>{tip}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ProgressionGrid({ progressions }: { progressions: Progression[] }) {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {progressions.map((p) => (
        <li key={p.id}>
          <ProgressionCard progression={p} />
        </li>
      ))}
    </ol>
  )
}

function TrackPicker({ current, onPick }: { current: string; onPick: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Trilha" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {tracksIn("progressoes").map((t) => (
        <TrackOption key={t.id} track={t} selected={t.id === current} onPick={() => onPick(t.id)} />
      ))}
    </div>
  )
}

function TrackOption({ track, selected, onPick }: { track: Track; selected: boolean; onPick: () => void }) {
  const { done, total } = useTrackProgress(track)
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onPick}
      className={cn(
        "flex flex-col gap-2 rounded-2xl border bg-card p-4 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        selected ? "border-primary bg-primary/10" : "border-border hover:border-primary/50 hover:bg-muted/60"
      )}
    >
      <span className="font-display text-2xl leading-tight font-bold">{track.name}</span>
      <span className="text-sm text-muted-foreground">{track.tagline}</span>
      <span className="mt-auto flex items-center gap-2 pt-1 text-xs text-muted-foreground tabular-nums">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <span className="block h-full rounded-full bg-primary" style={{ width: `${(done / total) * 100}%` }} />
        </span>
        {done}/{total}
      </span>
    </button>
  )
}

/** Rótulo curto: "1.2" na trilha, o número no PDF. */
function shortLabel(p: Progression) {
  if (p.collection === "trilha") return p.id.replace(/^[a-z]+/, "").replace("-", ".")
  if (p.collection === "pdf") return p.id
  return null
}

function ProgressionCard({ progression: p }: { progression: Progression }) {
  const label = shortLabel(p)
  const chords = uniqueChords(p)
  const preference = useSettings((s) => s.practiceTuning)
  const { retuned, fellBack } = progressionInTuning(p, preference)
  const chordOf = (id: string) => spellForKey(retuned.chordOf(id), p.key && transposeKey(p.key, retuned.delta))
  const tuningName = getTuning(retuned.tuningId).name
  const mastered = usePractice((s) => Boolean(s.mastered[p.id]))
  const bpmDone = useSettings((s) => (s.progressionBpms[p.id] ?? 0) >= p.bpm.goal)
  const meter = meterOf(p)
  return (
    <Link
      to={`/progressoes/${p.id}`}
      className="group flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-5 transition-colors outline-none hover:border-primary/60 hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex items-baseline gap-3">
        {label && <span className="font-display text-4xl leading-none font-extrabold text-primary tabular-nums">{label}</span>}
        <span className="min-w-0 font-display text-2xl leading-tight font-bold">
          {p.collection === "pdf" ? `Progressão ${p.id}` : p.title}
        </span>
        {(mastered || bpmDone) && (
          <CheckCircle2Icon aria-label="Concluído" className="ml-auto size-6 shrink-0 self-center text-in-tune" />
        )}
      </div>

      <BarNotation measures={p.measures} chordOf={chordOf} />

      <div className="grid grid-cols-4 gap-2">
        {chords.slice(0, 4).map((id) => (
          <ChordCard key={id} chord={chordOf(id)} size="sm" showName={false} className="w-full p-1.5" />
        ))}
      </div>

      <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>{getPattern(p.patternId).name}</span>
        {meter !== "4/4" && <span className="font-semibold tabular-nums">{meter}</span>}
        <span className="tabular-nums">
          {p.bpm.start} a {p.bpm.goal} BPM
        </span>
        {retuned.tuningId !== "padrao" && <span className="font-semibold text-primary">{tuningName}</span>}
        {fellBack && <span className="text-off-tune">na afinação original</span>}
      </p>
    </Link>
  )
}

/** Cifra em compassos, como no PDF: | D | G | A | G | */
export function BarNotation({
  measures,
  chordOf,
  className,
}: {
  measures: string[][]
  chordOf?: (id: string) => Chord
  className?: string
}) {
  const symbols = measures.map((m) => measureSymbols(m, chordOf))
  return (
    <p className={className} aria-label={`Compassos: ${symbols.map((m) => m.join(" e ")).join(", ")}`}>
      <span aria-hidden className="flex flex-wrap items-center font-display text-3xl font-bold">
        <span className="px-1.5 text-muted-foreground/60">|</span>
        {symbols.map((m, i) => (
          <span key={i} className="flex items-center">
            <span className="flex gap-2.5 px-1.5">
              {m.map((c, j) => (
                <span key={j}>{c}</span>
              ))}
            </span>
            <span className="px-1.5 text-muted-foreground/60">|</span>
          </span>
        ))}
      </span>
    </p>
  )
}
