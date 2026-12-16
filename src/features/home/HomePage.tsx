import { useEffect, useMemo } from "react"
import { Link } from "react-router"
import {
  BookOpenIcon,
  CheckIcon,
  CircleUserRoundIcon,
  FlameIcon,
  GaugeIcon,
  MetronomeIcon,
  PlayIcon,
} from "lucide-react"

import { ChordCard } from "@/components/chord/ChordCard"
import { StageBadge } from "@/components/practice/PracticeTools"
import {
  Field,
  Meter,
  Page,
  PageHeader,
  Panel,
  SectionHeader,
} from "@/components/layout/Page"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { cn } from "@/lib/utils"
import { ALL_CHORDS } from "@/features/chords/catalog"
import { progressionInTuning } from "@/features/chords/retune"
import { spellForKey } from "@/features/chords/transpose"
import { transposeKey } from "@/lib/music/harmony"
import {
  loadMyProgressions,
  useMyProgressions,
} from "@/features/progressions/my-progressions"
import { getPattern, meterOf } from "@/features/progressions/patterns"
import {
  uniqueChords,
  type Progression,
} from "@/features/progressions/progressions"
import { BarNotation } from "@/features/progressions/ProgressionsPage"
import { useTrackProgress } from "@/features/progressions/use-track-progress"
import { STATIC_PROGRESSIONS } from "@/features/progressions/library"
import {
  levelOf,
  TRACKS,
  trackOf,
  type Track,
} from "@/features/progressions/trilhas"
import { progressionBpm } from "@/features/metronome/transport"
import {
  dayKey,
  isDone,
  lastDays,
  practiceStreak,
  usePractice,
} from "@/stores/practice"
import { useSettings, type RoutineMinutes } from "@/stores/settings"
import { LEAD_TRACKS } from "@/features/solo/library"
import type { LeadTrack } from "@/features/solo/model"

import { RecentSongCard } from "@/features/repertorio/RecentSongCard"

import { dailyRoutine } from "./routine"

const WEEKDAY = ["D", "S", "T", "Q", "Q", "S", "S"]
const WEEKDAY_FULL = [
  "domingo",
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
]

function greeting(hour: number) {
  if (hour < 5) return "Boa madrugada"
  if (hour < 12) return "Bom dia"
  if (hour < 18) return "Boa tarde"
  return "Boa noite"
}

function minutes(seconds: number) {
  const m = Math.floor(seconds / 60)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`
}

/** Primeiro exercício ainda não concluído da trilha (ou o último, se acabou). */
function nextInTrack(
  track: Track,
  bpms: Record<string, number>,
  mastered: Record<string, true>
) {
  return (
    track.progressions.find((p) => !isDone(p, bpms, mastered)) ??
    track.progressions[track.progressions.length - 1]
  )
}

/** Um acorde diferente por dia, entre os acordes cheios do dicionário. */
function chordOfTheDay(day: string) {
  // acordes que aparecem nas trilhas: abertos e pestanas até a casa 5
  const pool = ALL_CHORDS.filter(
    (c) =>
      c.family === "aberto" ||
      c.family === "pdf" ||
      (c.family === "pestana" &&
        (c.barre?.fret ?? 99) <= 5 &&
        ["maior", "menor", "7", "m7"].includes(c.quality))
  )
  let hash = 0
  for (const ch of day) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return pool[hash % pool.length]
}

export function HomePage() {
  const { lastProgressionId, secondsByDay, mastered } = usePractice()
  const bpms = useSettings((s) => s.progressionBpms)
  const mine = useMyProgressions((s) => s.items)

  useEffect(() => {
    if (lastProgressionId?.startsWith("minha-")) void loadMyProgressions()
  }, [lastProgressionId])

  const today = dayKey()
  const last = [...STATIC_PROGRESSIONS, ...mine].find(
    (p) => p.id === lastProgressionId
  )
  // sem histórico: o primeiro exercício pendente da trilha de rock
  const featured = last ?? nextInTrack(TRACKS[0], bpms, mastered)
  const featuredTrack = trackOf(featured)
  const upNext =
    featuredTrack && isDone(featured, bpms, mastered)
      ? nextInTrack(featuredTrack, bpms, mastered)
      : undefined

  return (
    <Page>
      <PageHeader
        title={greeting(new Date().getHours())}
        description={
          (secondsByDay[today] ?? 0) >= 60
            ? `Você já tocou ${minutes(secondsByDay[today])} hoje. Cada minuto conta.`
            : "Afine, ligue o metrônomo e toque pelo menos alguns minutos hoje."
        }
        actions={
          <nav aria-label="Ferramentas" className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link to="/afinador">
                <GaugeIcon data-icon="inline-start" />
                Afinador
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/metronomo">
                <MetronomeIcon data-icon="inline-start" />
                Metrônomo
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/acordes">
                <BookOpenIcon data-icon="inline-start" />
                Acordes
              </Link>
            </Button>
            {/* no celular, o menu de baixo não tem a conta */}
            <Button variant="outline" asChild className="md:hidden">
              <Link to="/conta">
                <CircleUserRoundIcon data-icon="inline-start" />
                Minha conta
              </Link>
            </Button>
          </nav>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-12">
        <DailyRoutine day={today} className="xl:col-span-7 2xl:col-span-8" />
        <div className="flex flex-col gap-6 xl:col-span-5 2xl:col-span-4">
          <ContinueCard
            progression={featured}
            resumed={Boolean(last)}
            upNext={upNext}
          />
          <RecentSongCard />
          <PracticeMeter secondsByDay={secondsByDay} today={today} />
        </div>
      </div>

      <section aria-labelledby="trilhas-title" className="flex flex-col gap-5">
        <SectionHeader
          id="trilhas-title"
          title="Trilhas"
          size="lg"
          description="Cada trilha vai do primeiro passo ao nível avançado. Continue de onde parou em qualquer uma."
          actions={
            <Button variant="link" asChild className="px-0">
              <Link to="/progressoes">Ver todas as progressões</Link>
            </Button>
          }
        />
        <ol className="grid-cards">
          {TRACKS.map((t) => (
            <li key={t.id} className="flex">
              <ProgressionTrackCard
                track={t}
                next={nextInTrack(t, bpms, mastered)}
              />
            </li>
          ))}
          {LEAD_TRACKS.map((t) => (
            <li key={t.id} className="flex">
              <LeadTrackCard track={t} />
            </li>
          ))}
        </ol>
      </section>

      <ChordOfTheDay day={today} />
    </Page>
  )
}

function ContinueCard({
  progression: p,
  resumed,
  upNext,
}: {
  progression: Progression
  resumed: boolean
  upNext?: Progression
}) {
  const settings = useSettings()
  const { retuned } = useMemo(
    () => progressionInTuning(p, settings.practiceTuning),
    [p, settings.practiceTuning]
  )
  const chordOf = (id: string) =>
    spellForKey(
      retuned.chordOf(id),
      p.key && transposeKey(p.key, retuned.delta)
    )
  const bpm = progressionBpm(settings, { id: p.id, defaultBpm: p.bpm.start })
  const track = trackOf(p)
  const level = levelOf(p)
  const meter = meterOf(p)
  const title = p.collection === "pdf" ? `Progressão ${p.id}` : p.title

  return (
    <Panel
      tone="raised"
      aria-labelledby="continue-title"
      className="flex flex-col gap-5"
    >
      <div>
        <p className="text-sm font-semibold text-primary">
          {resumed ? "Continuar de onde parou" : "Comece por aqui"}
          {track && level && (
            <span className="font-normal text-muted-foreground">
              {" "}
              em {track.name}, nível {level.level}
            </span>
          )}
        </p>
        <h2
          id="continue-title"
          className="mt-1 font-display text-4xl leading-none font-extrabold tracking-tight"
        >
          {title}
        </h2>
        {p.goal && (
          <p className="mt-2 text-sm text-muted-foreground">{p.goal}</p>
        )}
      </div>

      <BarNotation measures={p.measures.slice(0, 8)} chordOf={chordOf} />

      <div className="grid grid-cols-4 gap-2.5">
        {uniqueChords(p)
          .slice(0, 4)
          .map((id) => (
            <ChordCard
              key={id}
              chord={chordOf(id)}
              size="sm"
              className="w-full"
            />
          ))}
      </div>

      <div className="flex flex-col gap-2">
        <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
          <span>{getPattern(p.patternId).name}</span>
          {meter !== "4/4" && <span className="tabular-nums">{meter}</span>}
          <span className="tabular-nums">
            <span className="font-semibold text-foreground">{bpm}</span> de{" "}
            {p.bpm.goal} BPM
          </span>
        </p>
        <Meter
          value={bpm}
          min={p.bpm.start}
          max={p.bpm.goal}
          label="Caminho até a meta de BPM"
          size="md"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          size="lg"
          asChild
          className="h-12 min-w-40 rounded-full text-base"
        >
          <Link to={`/progressoes/${p.id}`}>
            <PlayIcon data-icon="inline-start" className="fill-current" />
            {resumed ? "Continuar" : "Começar"}
          </Link>
        </Button>
        {upNext && upNext.id !== p.id && (
          <Button
            variant="outline"
            size="lg"
            asChild
            className="h-12 max-w-full rounded-full"
          >
            <Link to={`/progressoes/${upNext.id}`}>
              <span className="truncate">Próximo: {upNext.title}</span>
            </Link>
          </Button>
        )}
      </div>
    </Panel>
  )
}

/** Semana de prática como uma fileira de válvulas: quanto mais tempo, mais acesa. */
function PracticeMeter({
  secondsByDay,
  today,
}: {
  secondsByDay: Record<string, number>
  today: string
}) {
  const week = lastDays(secondsByDay, 7, today)
  const streak = practiceStreak(secondsByDay, today)
  const total = week.reduce((sum, d) => sum + d.seconds, 0)
  const max = Math.max(20 * 60, ...week.map((d) => d.seconds))

  return (
    <Panel
      tone="sunken"
      aria-labelledby="pratica-title"
      className="flex flex-col gap-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2
            id="pratica-title"
            className="font-display text-3xl leading-none font-bold"
          >
            Sua semana
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">
            {minutes(total)} nos últimos 7 dias
          </p>
        </div>
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold",
            streak > 0
              ? "bg-primary/15 text-primary"
              : "bg-muted text-muted-foreground"
          )}
        >
          <FlameIcon className="size-4" aria-hidden />
          <span className="tabular-nums">
            {streak} {streak === 1 ? "dia seguido" : "dias seguidos"}
          </span>
        </div>
      </div>

      <ol aria-label="Minutos por dia" className="flex items-end gap-2.5">
        {week.map(({ day, seconds }) => {
          const [y, m, d] = day.split("-").map(Number)
          const weekday = new Date(y, m - 1, d).getDay()
          const level = seconds / max
          const lit = seconds >= 60
          return (
            <li
              key={day}
              className="flex h-36 flex-1 flex-col items-center gap-2"
            >
              <span className="sr-only">
                {WEEKDAY_FULL[weekday]}: {minutes(seconds)}
              </span>
              <span
                aria-hidden
                className="h-4 text-xs text-muted-foreground tabular-nums"
              >
                {lit ? Math.round(seconds / 60) : ""}
              </span>
              <span
                aria-hidden
                className="relative flex w-full max-w-8 flex-1 items-end overflow-hidden rounded-full bg-muted/70"
              >
                <span
                  className={cn(
                    "w-full origin-bottom rounded-full transition-transform duration-500 ease-out-strong",
                    lit
                      ? "h-full bg-primary shadow-[0_0_14px_2px_var(--glow)]"
                      : "h-0"
                  )}
                  style={{
                    transform: `scaleY(${Math.max(lit ? 0.08 : 0, level)})`,
                  }}
                />
              </span>
              <span
                aria-hidden
                className={cn(
                  "text-xs font-semibold",
                  day === today ? "text-primary" : "text-muted-foreground"
                )}
              >
                {WEEKDAY[weekday]}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="text-xs text-muted-foreground">
        O tempo conta sozinho enquanto o metrônomo ou um exercício estão
        tocando.
      </p>
    </Panel>
  )
}

/** Cartão de trilha: nome, progresso e o próximo exercício. */
function TrackCard({
  name,
  tagline,
  href,
  done,
  total,
  next,
}: {
  name: string
  tagline: string
  href: string
  done: number
  total: number
  next: { href: string; label: string }
}) {
  const finished = done === total
  return (
    <article className="flex w-full flex-col gap-4 rounded-2xl border border-border/70 bg-surface-2/70 p-5 shadow-panel transition-colors duration-150 hover:border-border">
      <div className="min-w-0">
        <h3 className="font-display text-2xl leading-tight font-bold">
          <Link
            to={href}
            className="rounded-sm outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {name}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{tagline}</p>
      </div>
      <div className="mt-auto flex items-center gap-3">
        <Meter
          value={done}
          max={total}
          className="flex-1"
          tone={finished ? "ok" : "primary"}
          label={`Progresso em ${name}`}
        />
        <span className="text-sm text-muted-foreground tabular-nums">
          {done}/{total}
        </span>
      </div>
      <Button
        variant={finished ? "outline" : "secondary"}
        asChild
        className="w-full justify-start"
      >
        <Link to={next.href}>
          <PlayIcon data-icon="inline-start" />
          <span className="truncate">{finished ? "Revisar" : next.label}</span>
        </Link>
      </Button>
    </article>
  )
}

function ProgressionTrackCard({
  track,
  next,
}: {
  track: Track
  next: Progression
}) {
  const { done, total } = useTrackProgress(track)
  const level = levelOf(next)
  return (
    <TrackCard
      name={track.name}
      tagline={track.tagline}
      href={
        track.section === "solo"
          ? `/solo?aba=${track.id}`
          : `/progressoes?aba=trilha&trilha=${track.id}`
      }
      done={done}
      total={total}
      next={{
        href: `/progressoes/${next.id}`,
        label: `Nível ${level?.level ?? 1}: ${next.title}`,
      }}
    />
  )
}

function LeadTrackCard({ track }: { track: LeadTrack }) {
  const bpms = useSettings((s) => s.progressionBpms)
  const mastered = usePractice((s) => s.mastered)
  const done = track.exercises.filter((e) => isDone(e, bpms, mastered)).length
  const total = track.exercises.length
  const next =
    track.exercises.find((e) => !isDone(e, bpms, mastered)) ??
    track.exercises[total - 1]
  return (
    <TrackCard
      name={track.name}
      tagline={track.tagline}
      href={`/solo?aba=${track.id}`}
      done={done}
      total={total}
      next={{
        href: `/solo/${next.id}`,
        label: `Nível ${next.level}: ${next.title}`,
      }}
    />
  )
}

function ChordOfTheDay({ day }: { day: string }) {
  const chord = chordOfTheDay(day)
  return (
    <Panel
      aria-labelledby="acorde-dia-title"
      className="flex flex-wrap items-center gap-x-10 gap-y-6"
    >
      <ChordCard
        chord={chord}
        size="md"
        playable
        showPosition
        className="w-44"
      />
      <div className="max-w-[56ch]">
        <h2 id="acorde-dia-title" className="font-display text-3xl font-bold">
          Acorde do dia: {chord.name}
        </h2>
        <p className="mt-2 text-muted-foreground">
          Monte o acorde sem olhar para o diagrama, toque corda por corda e
          confira se todas soam limpas. Depois ouça o som certo no botão do
          cartão. Amanhã aparece outro.
        </p>
        <Button variant="outline" asChild className="mt-4">
          <Link to="/acordes">
            <BookOpenIcon data-icon="inline-start" />
            Abrir o dicionário de acordes
          </Link>
        </Button>
      </div>
    </Panel>
  )
}

/** Treino do dia: um bloco de cada área, em ordem, com o próximo exercício pendente. */
function DailyRoutine({ day, className }: { day: string; className?: string }) {
  const minutes = useSettings((s) => s.routineMinutes)
  const bpms = useSettings((s) => s.progressionBpms)
  const mastered = usePractice((s) => s.mastered)
  const doneBlocks = usePractice((s) => s.routineByDay[day])
  const blocks = useMemo(
    () => dailyRoutine(minutes, day, { bpms, mastered }),
    [minutes, day, bpms, mastered]
  )
  const done = blocks.filter((b) => doneBlocks?.includes(b.id)).length
  const allDone = done === blocks.length

  return (
    <Panel
      tone="raised"
      pad="lg"
      aria-labelledby="treino-title"
      className={cn("flex flex-col gap-6 border-primary/35", className)}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="treino-title"
            className="font-display text-4xl leading-none font-extrabold tracking-tight md:text-[2.75rem]"
          >
            Treino do dia
          </h2>
          <p
            className={cn(
              "mt-2 text-sm tabular-nums",
              allDone ? "font-semibold text-in-tune" : "text-muted-foreground"
            )}
          >
            {allDone
              ? "Tudo feito hoje. Amanhã tem mais."
              : `${done} de ${blocks.length} blocos feitos. Siga na ordem: aquecimento primeiro.`}
          </p>
        </div>
        <Field label="Tempo de hoje">
          {(id) => (
            <Segmented
              aria-labelledby={id}
              value={String(minutes)}
              onValueChange={(v) =>
                useSettings
                  .getState()
                  .set({ routineMinutes: Number(v) as RoutineMinutes })
              }
              options={[
                { value: "15", label: "15 min" },
                { value: "30", label: "30 min" },
                { value: "60", label: "1 hora" },
              ]}
            />
          )}
        </Field>
      </div>

      <Meter
        value={done}
        max={blocks.length}
        tone={allDone ? "ok" : "primary"}
        label="Blocos feitos hoje"
      />

      <ol className="flex flex-col">
        {blocks.map((b, i) => {
          const checked = Boolean(doneBlocks?.includes(b.id))
          const last = i === blocks.length - 1
          return (
            <li
              key={b.id}
              className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 pb-5 last:pb-0 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
            >
              {/* corrente que liga as etapas */}
              {!last && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-11 bottom-1 left-[1.1875rem] w-0.5 rounded-full",
                    checked ? "bg-in-tune/60" : "bg-border"
                  )}
                />
              )}
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                aria-label={`Marcar "${b.name}" como feito`}
                onClick={() =>
                  usePractice.getState().toggleRoutineBlock(b.id, day)
                }
                className={cn(
                  "relative flex size-10 items-center justify-center rounded-full border-2 font-display text-lg font-bold outline-none",
                  "transition-[background-color,border-color,color,transform] duration-150 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
                  checked
                    ? "border-in-tune bg-in-tune text-ink"
                    : "border-border bg-surface-2 text-muted-foreground hover:border-primary hover:text-foreground"
                )}
              >
                {checked ? <CheckIcon className="size-5" aria-hidden /> : i + 1}
              </button>
              <div className="min-w-0 pt-1">
                <p
                  className={cn(
                    "flex flex-wrap items-center gap-x-3 gap-y-1",
                    checked && "text-muted-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "font-display text-2xl leading-none font-bold",
                      checked && "line-through decoration-2"
                    )}
                  >
                    {b.name}
                  </span>
                  <span className="text-sm font-semibold text-primary tabular-nums">
                    {b.minutes} min
                  </span>
                  {b.item && <StageBadge stage={b.item.stage} />}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {b.item && (
                    <span className="font-semibold text-foreground">
                      {b.item.title}.{" "}
                    </span>
                  )}
                  {b.hint}
                </p>
              </div>
              <Button
                variant={checked ? "ghost" : "secondary"}
                asChild
                className="col-start-2 mt-3 justify-self-start sm:col-start-3 sm:mt-0 sm:self-center"
              >
                <Link to={b.href}>
                  <PlayIcon data-icon="inline-start" />
                  Abrir
                </Link>
              </Button>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
