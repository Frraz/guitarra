import { useEffect } from "react"
import { Link, useSearchParams } from "react-router"
import {
  CheckCircle2Icon,
  PlusIcon,
  RotateCwIcon,
  TriangleAlertIcon,
} from "lucide-react"

import { EmptyState, Meter, Page, PageHeader } from "@/components/layout/Page"
import { ChordCard } from "@/components/chord/ChordCard"
import { LineTabs } from "@/components/ui/segmented"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent } from "@/components/ui/tabs"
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

import {
  measureSymbols,
  PDF_PROGRESSIONS,
  uniqueChords,
  type Collection,
  type Progression,
} from "./progressions"
import { StageBadge } from "@/components/practice/PracticeTools"

import { getTrack, tracksIn, type Level, type Track } from "./trilhas"
import { useTrackProgress } from "./use-track-progress"

const TAB_ORDER: Collection[] = ["trilha", "pdf", "minhas"]

export function ProgressionsPage() {
  const [params, setParams] = useSearchParams()
  const tab = TAB_ORDER.find((t) => t === params.get("aba")) ?? "trilha"
  const picked = getTrack(params.get("trilha"))
  const track =
    picked && picked.section === "progressoes"
      ? picked
      : tracksIn("progressoes")[0]
  const mine = useMyProgressions()

  useEffect(() => {
    void loadMyProgressions()
  }, [])

  return (
    <Page>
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
        onValueChange={(v) =>
          setParams(
            v === "trilha" ? { aba: v, trilha: track.id } : { aba: v },
            { replace: true }
          )
        }
        className="flex flex-col gap-8"
      >
        <LineTabs
          aria-label="Coleções"
          value={tab}
          items={TAB_ORDER.map((t) => ({
            value: t,
            label: (
              <>
                {COLLECTION_NAMES[t]}
                {t === "minhas" && mine.items.length > 0 && (
                  <span className="text-sm text-muted-foreground tabular-nums">
                    ({mine.items.length})
                  </span>
                )}
              </>
            ),
          }))}
        />

        <TabsContent
          value="trilha"
          className="flex flex-col gap-12 outline-none"
        >
          <div className="flex flex-col gap-5">
            <TrackPicker
              current={track.id}
              onPick={(id) =>
                setParams({ aba: "trilha", trilha: id }, { replace: true })
              }
            />
            <p className="max-w-[68ch] text-base text-muted-foreground">
              {track.description} A afinação escolhida acima vale para todos os
              exercícios.
            </p>
          </div>
          {track.levels.map((level) => (
            <section
              key={level.level}
              aria-labelledby={`nivel-${track.id}-${level.level}`}
              className="flex flex-col gap-5"
            >
              <LevelHeader
                level={level}
                id={`nivel-${track.id}-${level.level}`}
              />
              <ProgressionGrid
                progressions={track.progressions.filter(
                  (p) => p.level === level.level
                )}
              />
            </section>
          ))}
        </TabsContent>

        <TabsContent value="pdf" className="flex flex-col gap-6 outline-none">
          <p className="max-w-[68ch] text-base text-muted-foreground">
            As 12 progressões do material, com acordes abertos. Toque cada
            acorde para baixo, uma vez por troca, e ouça a sonoridade.
          </p>
          <ProgressionGrid progressions={PDF_PROGRESSIONS} />
        </TabsContent>

        <TabsContent
          value="minhas"
          className="flex flex-col gap-6 outline-none"
        >
          {mine.status === "error" && (
            <Alert variant="destructive">
              <TriangleAlertIcon />
              <AlertTitle>Não deu para carregar suas progressões</AlertTitle>
              <AlertDescription className="flex flex-col items-start gap-2">
                {mine.error}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void loadMyProgressions(true)}
                >
                  <RotateCwIcon data-icon="inline-start" />
                  Tentar de novo
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {mine.status === "loading" && mine.items.length === 0 && (
            <div aria-busy className="grid-cards">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-64 animate-pulse rounded-2xl bg-surface-2/70"
                />
              ))}
            </div>
          )}
          {mine.status === "ready" && mine.items.length === 0 && (
            <EmptyState
              title="Nenhuma progressão sua ainda"
              action={
                <Button asChild>
                  <Link to="/progressoes/nova">
                    <PlusIcon data-icon="inline-start" />
                    Nova progressão
                  </Link>
                </Button>
              }
            >
              Monte a sua: escolha a afinação, a levada e os acordes de cada
              compasso. Ela fica salva no arquivo dados/minhas-progressoes.json,
              dentro da pasta do projeto.
            </EmptyState>
          )}
          {mine.items.length > 0 && (
            <ProgressionGrid progressions={mine.items} />
          )}
        </TabsContent>
      </Tabs>
    </Page>
  )
}

/** Cabeçalho de um nível: número, estágio, título, objetivo e dicas. */
export function LevelHeader({ level, id }: { level: Level; id: string }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10 2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div>
        <p className="flex flex-wrap items-center gap-3 font-display text-xl font-bold text-primary">
          Nível {level.level}
          <StageBadge stage={level.stage} className="font-sans" />
        </p>
        <h2
          id={id}
          className="mt-0.5 font-display text-4xl leading-none font-extrabold tracking-tight"
        >
          {level.title}
        </h2>
        <p className="mt-2.5 max-w-[64ch] text-muted-foreground">
          {level.goal}
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          No estilo de{" "}
          <span className="font-semibold text-foreground">
            {level.styleOf.join(", ")}
          </span>
        </p>
      </div>
      <ul
        aria-label="Dicas do nível"
        className="flex flex-col gap-2 self-start rounded-2xl border border-border/60 bg-rail/60 p-4 text-sm"
      >
        {level.tips.map((tip) => (
          <li key={tip} className="flex gap-2.5">
            <span
              aria-hidden
              className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary"
            />
            <span>{tip}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ProgressionGrid({
  progressions,
}: {
  progressions: Progression[]
}) {
  return (
    <ol className="grid-cards">
      {progressions.map((p) => (
        <li key={p.id} className="flex">
          <ProgressionCard progression={p} />
        </li>
      ))}
    </ol>
  )
}

function TrackPicker({
  current,
  onPick,
}: {
  current: string
  onPick: (id: string) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Trilha"
      className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-3"
    >
      {tracksIn("progressoes").map((t) => (
        <TrackOption
          key={t.id}
          track={t}
          selected={t.id === current}
          onPick={() => onPick(t.id)}
        />
      ))}
    </div>
  )
}

function TrackOption({
  track,
  selected,
  onPick,
}: {
  track: Track
  selected: boolean
  onPick: () => void
}) {
  const { done, total } = useTrackProgress(track)
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onPick}
      className={cn(
        "flex flex-col gap-2 rounded-2xl border p-4 text-left transition-[background-color,border-color] duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        selected
          ? "border-primary/70 bg-primary/10 shadow-[0_10px_26px_-16px_var(--glow)]"
          : "border-border/70 bg-surface-2/70 hover:border-primary/40 hover:bg-surface-3/70"
      )}
    >
      <span className="font-display text-2xl leading-tight font-bold">
        {track.name}
      </span>
      <span className="text-sm text-muted-foreground">{track.tagline}</span>
      <span className="mt-auto flex items-center gap-2 pt-1 text-xs text-muted-foreground tabular-nums">
        <Meter value={done} max={total} className="flex-1" />
        {done}/{total}
      </span>
    </button>
  )
}

/** Rótulo curto: "1.2" na trilha, o número no PDF. */
function shortLabel(p: Progression) {
  if (p.collection === "trilha")
    return p.id.replace(/^[a-z]+/, "").replace("-", ".")
  if (p.collection === "pdf") return p.id
  return null
}

function ProgressionCard({ progression: p }: { progression: Progression }) {
  const label = shortLabel(p)
  const chords = uniqueChords(p)
  const preference = useSettings((s) => s.practiceTuning)
  const { retuned, fellBack } = progressionInTuning(p, preference)
  const chordOf = (id: string) =>
    spellForKey(
      retuned.chordOf(id),
      p.key && transposeKey(p.key, retuned.delta)
    )
  const tuningName = getTuning(retuned.tuningId).name
  const mastered = usePractice((s) => Boolean(s.mastered[p.id]))
  const bpmDone = useSettings(
    (s) => (s.progressionBpms[p.id] ?? 0) >= p.bpm.goal
  )
  const meter = meterOf(p)
  return (
    <Link to={`/progressoes/${p.id}`} className={exerciseCardClass}>
      <div className="flex items-baseline gap-3">
        {label && (
          <span className="font-display text-4xl leading-none font-extrabold text-primary tabular-nums">
            {label}
          </span>
        )}
        <span className="min-w-0 font-display text-2xl leading-tight font-bold">
          {p.collection === "pdf" ? `Progressão ${p.id}` : p.title}
        </span>
        {(mastered || bpmDone) && (
          <CheckCircle2Icon
            aria-label="Concluído"
            className="ml-auto size-6 shrink-0 self-center text-in-tune"
          />
        )}
      </div>

      <BarNotation measures={p.measures} chordOf={chordOf} />

      <div className="grid grid-cols-4 gap-2">
        {chords.slice(0, 4).map((id) => (
          <ChordCard
            key={id}
            chord={chordOf(id)}
            size="sm"
            showName={false}
            className="w-full p-1.5"
          />
        ))}
      </div>

      <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>{getPattern(p.patternId).name}</span>
        {meter !== "4/4" && (
          <span className="font-semibold tabular-nums">{meter}</span>
        )}
        <span className="tabular-nums">
          {p.bpm.start} a {p.bpm.goal} BPM
        </span>
        {retuned.tuningId !== "padrao" && (
          <span className="font-semibold text-primary">{tuningName}</span>
        )}
        {fellBack && (
          <span className="text-off-tune">na afinação original</span>
        )}
      </p>
    </Link>
  )
}

/** Base visual dos cartões de exercício (progressões e solo). */
export const exerciseCardClass =
  "group flex w-full flex-col gap-4 rounded-2xl border border-border/70 bg-surface-2/70 p-5 shadow-panel outline-none transition-[background-color,border-color,transform] duration-150 ease-out hover:border-primary/50 hover:bg-surface-3/70 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]"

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
    <p
      className={className}
      aria-label={`Compassos: ${symbols.map((m) => m.join(" e ")).join(", ")}`}
    >
      <span
        aria-hidden
        className="flex flex-wrap items-center font-display text-3xl font-bold"
      >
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
