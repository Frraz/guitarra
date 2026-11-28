import { useEffect, useMemo } from "react"
import { Link } from "react-router"
import { BookOpenIcon, CheckIcon, FlameIcon, GaugeIcon, MetronomeIcon, PlayIcon } from "lucide-react"

import { ChordCard } from "@/components/chord/ChordCard"
import { StageBadge } from "@/components/practice/PracticeTools"
import { Label } from "@/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { ALL_CHORDS } from "@/features/chords/catalog"
import { progressionInTuning } from "@/features/chords/retune"
import { spellForKey } from "@/features/chords/transpose"
import { transposeKey } from "@/lib/music/harmony"
import { loadMyProgressions, useMyProgressions } from "@/features/progressions/my-progressions"
import { getPattern, meterOf } from "@/features/progressions/patterns"
import { uniqueChords, type Progression } from "@/features/progressions/progressions"
import { BarNotation } from "@/features/progressions/ProgressionsPage"
import { useTrackProgress } from "@/features/progressions/use-track-progress"
import { STATIC_PROGRESSIONS } from "@/features/progressions/library"
import { levelOf, TRACKS, trackOf, type Track } from "@/features/progressions/trilhas"
import { progressionBpm } from "@/features/metronome/transport"
import { dayKey, isDone, lastDays, practiceStreak, usePractice } from "@/stores/practice"
import { useSettings, type RoutineMinutes } from "@/stores/settings"
import { LEAD_TRACKS } from "@/features/solo/library"
import type { LeadTrack } from "@/features/solo/model"

import { dailyRoutine } from "./routine"

const WEEKDAY = ["D", "S", "T", "Q", "Q", "S", "S"]
const WEEKDAY_FULL = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"]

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
function nextInTrack(track: Track, bpms: Record<string, number>, mastered: Record<string, true>) {
  return track.progressions.find((p) => !isDone(p, bpms, mastered)) ?? track.progressions[track.progressions.length - 1]
}

/** Um acorde diferente por dia, entre os acordes cheios do dicionário. */
function chordOfTheDay(day: string) {
  // acordes que aparecem nas trilhas: abertos e pestanas até a casa 5
  const pool = ALL_CHORDS.filter(
    (c) =>
      c.family === "aberto" ||
      c.family === "pdf" ||
      (c.family === "pestana" && (c.barre?.fret ?? 99) <= 5 && ["maior", "menor", "7", "m7"].includes(c.quality))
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
  const last = [...STATIC_PROGRESSIONS, ...mine].find((p) => p.id === lastProgressionId)
  // sem histórico: o primeiro exercício pendente da trilha de rock
  const featured = last ?? nextInTrack(TRACKS[0], bpms, mastered)
  const featuredTrack = trackOf(featured)
  const upNext =
    featuredTrack && isDone(featured, bpms, mastered) ? nextInTrack(featuredTrack, bpms, mastered) : undefined

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-8 md:px-10 md:py-12">
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div>
          <h1 className="font-display text-5xl font-extrabold tracking-tight md:text-6xl">
            {greeting(new Date().getHours())}
          </h1>
          <p className="mt-2 max-w-[60ch] text-muted-foreground">
            {(secondsByDay[today] ?? 0) >= 60
              ? `Você já tocou ${minutes(secondsByDay[today])} hoje. Cada minuto conta.`
              : "Afine, ligue o metrônomo e toque pelo menos alguns minutos hoje."}
          </p>
        </div>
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
        </nav>
      </header>

      <DailyRoutine day={today} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <ContinueCard progression={featured} resumed={Boolean(last)} upNext={upNext} />
        <PracticeMeter secondsByDay={secondsByDay} today={today} />
      </div>

      <section aria-labelledby="trilhas-title" className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="trilhas-title" className="font-display text-4xl font-extrabold tracking-tight">
            Trilhas
          </h2>
          <Link to="/progressoes" className="text-sm font-semibold text-primary hover:underline">
            Ver todas as progressões
          </Link>
        </div>
        <ol className="flex flex-col divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card/60">
          {TRACKS.map((t) => (
            <TrackRow key={t.id} track={t} next={nextInTrack(t, bpms, mastered)} />
          ))}
          {LEAD_TRACKS.map((t) => (
            <LeadTrackRow key={t.id} track={t} />
          ))}
        </ol>
      </section>

      <ChordOfTheDay day={today} />
    </div>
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
  const { retuned } = useMemo(() => progressionInTuning(p, settings.practiceTuning), [p, settings.practiceTuning])
  const chordOf = (id: string) => spellForKey(retuned.chordOf(id), p.key && transposeKey(p.key, retuned.delta))
  const bpm = progressionBpm(settings, { id: p.id, defaultBpm: p.bpm.start })
  const track = trackOf(p)
  const level = levelOf(p)
  const span = Math.max(1, p.bpm.goal - p.bpm.start)
  const progress = Math.min(1, Math.max(0, (bpm - p.bpm.start) / span))
  const meter = meterOf(p)
  const title = p.collection === "pdf" ? `Progressão ${p.id}` : p.title

  return (
    <section
      aria-labelledby="continue-title"
      className="flex flex-col gap-6 rounded-3xl border border-border bg-card p-5 md:p-7"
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
        <h2 id="continue-title" className="mt-1 font-display text-4xl leading-tight font-extrabold tracking-tight md:text-5xl">
          {title}
        </h2>
        {p.goal && <p className="mt-2 max-w-[60ch] text-muted-foreground">{p.goal}</p>}
      </div>

      <BarNotation measures={p.measures.slice(0, 8)} chordOf={chordOf} />

      <div className="flex flex-wrap gap-3">
        {uniqueChords(p)
          .slice(0, 5)
          .map((id) => (
            <ChordCard key={id} chord={chordOf(id)} size="sm" className="w-24" />
          ))}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="flex min-w-56 flex-1 flex-col gap-2">
          <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
            <span>{getPattern(p.patternId).name}</span>
            {meter !== "4/4" && <span className="tabular-nums">{meter}</span>}
            <span className="tabular-nums">
              <span className="font-semibold text-foreground">{bpm}</span> de {p.bpm.goal} BPM
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Caminho até a meta de BPM"
            aria-valuemin={p.bpm.start}
            aria-valuemax={p.bpm.goal}
            aria-valuenow={bpm}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {upNext && upNext.id !== p.id && (
            <Button variant="outline" size="lg" asChild className="h-12 rounded-full">
              <Link to={`/progressoes/${upNext.id}`}>Próximo: {upNext.title}</Link>
            </Button>
          )}
          <Button size="lg" asChild className="h-12 min-w-40 rounded-full text-base">
            <Link to={`/progressoes/${p.id}`}>
              <PlayIcon data-icon="inline-start" />
              {resumed ? "Continuar" : "Começar"}
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}

/** Semana de prática como uma fileira de válvulas: quanto mais tempo, mais acesa. */
function PracticeMeter({ secondsByDay, today }: { secondsByDay: Record<string, number>; today: string }) {
  const week = lastDays(secondsByDay, 7, today)
  const streak = practiceStreak(secondsByDay, today)
  const total = week.reduce((sum, d) => sum + d.seconds, 0)
  const max = Math.max(20 * 60, ...week.map((d) => d.seconds))

  return (
    <section
      aria-labelledby="pratica-title"
      className="flex flex-col gap-6 rounded-3xl border border-border bg-rail p-5 md:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="pratica-title" className="font-display text-3xl font-bold">
            Sua semana
          </h2>
          <p className="text-sm text-muted-foreground tabular-nums">{minutes(total)} nos últimos 7 dias</p>
        </div>
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold",
            streak > 0 ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
          )}
        >
          <FlameIcon className="size-4" aria-hidden />
          <span className="tabular-nums">
            {streak} {streak === 1 ? "dia seguido" : "dias seguidos"}
          </span>
        </div>
      </div>

      <ol aria-label="Minutos por dia" className="flex flex-1 items-end gap-2.5">
        {week.map(({ day, seconds }) => {
          const [y, m, d] = day.split("-").map(Number)
          const weekday = new Date(y, m - 1, d).getDay()
          const level = seconds / max
          const lit = seconds >= 60
          return (
            <li key={day} className="flex min-h-40 flex-1 flex-col items-center gap-2">
              <span className="sr-only">
                {WEEKDAY_FULL[weekday]}: {minutes(seconds)}
              </span>
              <span aria-hidden className="text-xs text-muted-foreground tabular-nums">
                {lit ? Math.round(seconds / 60) : ""}
              </span>
              <span aria-hidden className="relative flex w-full max-w-9 flex-1 items-end overflow-hidden rounded-full bg-muted/70">
                <span
                  className={cn(
                    "w-full rounded-full transition-[height] duration-500",
                    lit ? "bg-primary shadow-[0_0_14px_2px_color-mix(in_oklab,var(--primary)_45%,transparent)]" : "bg-transparent"
                  )}
                  style={{ height: `${Math.max(lit ? 8 : 0, level * 100)}%` }}
                />
              </span>
              <span
                aria-hidden
                className={cn("text-xs font-semibold", day === today ? "text-primary" : "text-muted-foreground")}
              >
                {WEEKDAY[weekday]}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="text-xs text-muted-foreground">
        O tempo conta sozinho enquanto o metrônomo ou uma progressão estão tocando.
      </p>
    </section>
  )
}

function TrackRow({ track, next }: { track: Track; next: Progression }) {
  const { done, total } = useTrackProgress(track)
  const level = levelOf(next)
  const finished = done === total
  return (
    <li className="grid items-center gap-x-8 gap-y-3 p-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.9fr)] md:px-7">
      <div className="min-w-0">
        <Link
          to={track.section === "solo" ? `/solo?aba=${track.id}` : `/progressoes?aba=trilha&trilha=${track.id}`}
          className="font-display text-2xl font-bold hover:text-primary focus-visible:text-primary focus-visible:outline-none"
        >
          {track.name}
        </Link>
        <p className="text-sm text-muted-foreground">{track.tagline}</p>
      </div>
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <span className="text-sm text-muted-foreground tabular-nums">
          {done}/{total}
        </span>
      </div>
      <Button
        variant={finished ? "outline" : "secondary"}
        asChild
        className="max-w-full justify-self-start truncate md:justify-self-end"
      >
        <Link to={`/progressoes/${next.id}`}>
          {finished ? "Revisar" : `Nível ${level?.level ?? 1}: ${next.title}`}
        </Link>
      </Button>
    </li>
  )
}

function ChordOfTheDay({ day }: { day: string }) {
  const chord = chordOfTheDay(day)
  return (
    <section
      aria-labelledby="acorde-dia-title"
      className="flex flex-wrap items-center gap-x-10 gap-y-6 rounded-3xl border border-border bg-card/60 p-5 md:p-7"
    >
      <ChordCard chord={chord} size="md" playable showPosition className="w-44" />
      <div className="max-w-[56ch]">
        <h2 id="acorde-dia-title" className="font-display text-3xl font-bold">
          Acorde do dia
        </h2>
        <p className="mt-2 text-muted-foreground">
          Monte o {chord.name} sem olhar para o diagrama, toque corda por corda e confira se todas soam limpas. Depois
          ouça o som certo no botão do cartão. Amanhã aparece outro.
        </p>
        <Button variant="outline" asChild className="mt-4">
          <Link to="/acordes">Abrir o dicionário de acordes</Link>
        </Button>
      </div>
    </section>
  )
}

function LeadTrackRow({ track }: { track: LeadTrack }) {
  const bpms = useSettings((s) => s.progressionBpms)
  const mastered = usePractice((s) => s.mastered)
  const done = track.exercises.filter((e) => isDone(e, bpms, mastered)).length
  const total = track.exercises.length
  const next = track.exercises.find((e) => !isDone(e, bpms, mastered)) ?? track.exercises[total - 1]
  return (
    <li className="grid items-center gap-x-8 gap-y-3 p-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.9fr)] md:px-7">
      <div className="min-w-0">
        <Link
          to={`/solo?aba=${track.id}`}
          className="font-display text-2xl font-bold hover:text-primary focus-visible:text-primary focus-visible:outline-none"
        >
          {track.name}
        </Link>
        <p className="text-sm text-muted-foreground">{track.tagline}</p>
      </div>
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <span className="text-sm text-muted-foreground tabular-nums">
          {done}/{total}
        </span>
      </div>
      <Button
        variant={done === total ? "outline" : "secondary"}
        asChild
        className="max-w-full justify-self-start truncate md:justify-self-end"
      >
        <Link to={`/solo/${next.id}`}>{done === total ? "Revisar" : `Nível ${next.level}: ${next.title}`}</Link>
      </Button>
    </li>
  )
}

/** Treino do dia: um bloco de cada área, com o próximo exercício pendente. */
function DailyRoutine({ day }: { day: string }) {
  const minutes = useSettings((s) => s.routineMinutes)
  const bpms = useSettings((s) => s.progressionBpms)
  const mastered = usePractice((s) => s.mastered)
  const doneBlocks = usePractice((s) => s.routineByDay[day])
  const blocks = useMemo(() => dailyRoutine(minutes, day, { bpms, mastered }), [minutes, day, bpms, mastered])
  const done = blocks.filter((b) => doneBlocks?.includes(b.id)).length

  return (
    <section aria-labelledby="treino-title" className="flex flex-col gap-5 rounded-3xl border border-primary/40 bg-card p-5 md:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="treino-title" className="font-display text-4xl font-extrabold tracking-tight">
            Treino do dia
          </h2>
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">
            {done === blocks.length
              ? "Tudo feito hoje. Amanhã tem mais."
              : `${done} de ${blocks.length} blocos feitos. Siga na ordem: aquecimento primeiro.`}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label id="treino-min">Tempo de hoje</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="treino-min"
            value={String(minutes)}
            onValueChange={(v) => v && useSettings.getState().set({ routineMinutes: Number(v) as RoutineMinutes })}
          >
            <ToggleGroupItem value="15" className="h-10 px-3">15 min</ToggleGroupItem>
            <ToggleGroupItem value="30" className="h-10 px-3">30 min</ToggleGroupItem>
            <ToggleGroupItem value="60" className="h-10 px-3">1 hora</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <ol className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border">
        {blocks.map((b, i) => {
          const checked = Boolean(doneBlocks?.includes(b.id))
          return (
            <li
              key={b.id}
              className={cn(
                "grid items-center gap-x-5 gap-y-2 p-4 md:grid-cols-[auto_minmax(0,1fr)_auto] md:px-5",
                checked && "bg-muted/40"
              )}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                aria-label={`Marcar "${b.name}" como feito`}
                onClick={() => usePractice.getState().toggleRoutineBlock(b.id, day)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-full border-2 font-display text-lg font-bold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  checked ? "border-in-tune bg-in-tune text-ink" : "border-border text-muted-foreground hover:border-primary"
                )}
              >
                {checked ? <CheckIcon className="size-5" aria-hidden /> : i + 1}
              </button>
              <div className="min-w-0">
                <p className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", checked && "text-muted-foreground line-through")}>
                  <span className="font-display text-2xl font-bold">{b.name}</span>
                  <span className="text-sm font-semibold text-primary tabular-nums">{b.minutes} min</span>
                  {b.item && <StageBadge stage={b.item.stage} />}
                </p>
                <p className="text-sm text-muted-foreground">
                  {b.item && <span className="font-semibold text-foreground">{b.item.title}. </span>}
                  {b.hint}
                </p>
              </div>
              <Button variant={checked ? "outline" : "secondary"} asChild className="justify-self-start md:justify-self-end">
                <Link to={b.href}>
                  <PlayIcon data-icon="inline-start" />
                  Abrir
                </Link>
              </Button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
