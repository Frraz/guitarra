import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, Navigate, useParams } from "react-router"
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HandIcon,
  Maximize2Icon,
  MusicIcon,
  PlayIcon,
  SquareIcon,
  XIcon,
} from "lucide-react"

import { KeySelect, StageBadge, TrainingOptions } from "@/components/practice/PracticeTools"
import { Stepper } from "@/components/Stepper"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { getAudioContext } from "@/lib/audio/audio-context"
import { schedulePick } from "@/lib/audio/pluck"
import { intervalLabel, mod12 } from "@/lib/music/scales"
import { portugueseName } from "@/lib/music/notes"
import { useTransportHotkeys } from "@/hooks/use-transport-hotkeys"
import { noteName } from "@/features/chords/shapes"
import { BeatLights } from "@/features/metronome/BeatLights"
import { useTapTempo } from "@/features/metronome/BpmControl"
import { metronome, type TickEvent } from "@/features/metronome/engine"
import { Shortcuts } from "@/features/metronome/MetronomePage"
import {
  progressionBpm,
  setProgressionContext,
  stopTransport,
  toggleTransport,
  useTransport,
} from "@/features/metronome/transport"
import { BPM_MAX, BPM_MIN, clampBpm, useSettings, type LeadPlayback } from "@/stores/settings"
import { isDone, usePractice } from "@/stores/practice"

import { Fretboard, FretboardLegend, type Dot } from "./Fretboard"
import { fretSpan, pcAt } from "./fretboard"
import { getLeadExercise, leadNoteSound, leadSiblings, leadStepsInKey, leadTrackOf, uniquePositions } from "./library"
import { SUBDIVISION_NAMES, type LeadExercise, type LeadStep } from "./model"
import { TabLegend, TabView } from "./TabView"

const ACCENTS: (0 | 1 | 2)[] = [2, 0, 0, 0]

export function LeadPlayerPage() {
  const { id } = useParams()
  const exercise = getLeadExercise(id)
  if (!exercise) return <Navigate to="/solo" replace />
  return <LeadPlayer key={exercise.id} exercise={exercise} />
}

/** Passo atual para um tique do metrônomo (ou −1 fora da prática). */
function stepAt(tick: TickEvent | null, subdivision: number, length: number) {
  if (!tick || tick.isCountIn) return -1
  return (((tick.absoluteBeat * subdivision + tick.sub) % length) + length) % length
}

/** Janela do braço que mostra o exercício inteiro (no mínimo 12 casas). */
function neckWindow(steps: LeadStep[]): [number, number] {
  const positions = uniquePositions(steps)
  if (positions.length === 0) return [0, 12]
  const [min, max] = fretSpan(positions)
  const from = min <= 2 ? 0 : min - 1
  return [from, Math.min(22, Math.max(from + 12, max + 1))]
}

function LeadPlayer({ exercise }: { exercise: LeadExercise }) {
  const settings = useSettings()
  const { playing, owner, tick } = useTransport()
  const active = playing && owner === "solo"
  const myTick = active ? tick : null
  const [focus, setFocus] = useState(false)
  const track = leadTrackOf(exercise)
  const level = track.levels[exercise.level - 1]

  const delta = settings.progressionKeys[exercise.id] ?? 0
  const { steps } = useMemo(() => leadStepsInKey(exercise, delta), [exercise, delta])
  const root = exercise.root === undefined ? undefined : mod12(exercise.root + delta)
  const barsPerLoop = steps.length / (4 * exercise.subdivision)

  const bpm = progressionBpm(settings, { id: exercise.id, defaultBpm: exercise.bpm.start })
  const setBpm = useCallback(
    (value: number) => useSettings.getState().setProgressionBpm(exercise.id, value),
    [exercise.id]
  )
  const { tap, count } = useTapTempo(setBpm)
  const toggle = useCallback(() => toggleTransport("solo"), [])
  const closeFocus = useCallback(() => setFocus(false), [])

  useTransportHotkeys({
    onToggle: toggle,
    onBpmDelta: (d) =>
      setBpm(clampBpm(progressionBpm(useSettings.getState(), { id: exercise.id, defaultBpm: exercise.bpm.start }) + d)),
    onTap: tap,
    onEscape: closeFocus,
  })

  useEffect(() => {
    setProgressionContext({
      id: exercise.id,
      defaultBpm: exercise.bpm.start,
      subdivision: exercise.subdivision,
      beatsPerBar: 4,
      accents: ACCENTS,
      goal: exercise.bpm.goal,
      barsPerLoop,
    })
    return () => {
      stopTransport("solo")
      setProgressionContext(null)
    }
  }, [exercise.id, exercise.bpm.start, exercise.bpm.goal, exercise.subdivision, barsPerLoop])

  // as notas soam no tempo exato, junto com o clique
  useEffect(() => {
    return metronome.onSchedule((e: TickEvent) => {
      const st = useSettings.getState()
      if (st.leadPlayback !== "junto" || e.isCountIn || useTransport.getState().owner !== "solo") return
      const step = steps[stepAt(e, exercise.subdivision, steps.length)]
      if (!step) return
      const { frequency, volume } = leadNoteSound(step, st.a4)
      schedulePick(getAudioContext(), frequency, {
        when: e.time,
        volume,
        distorted: exercise.tone === "drive",
        group: "solo",
        chokeFirst: true,
      })
    })
  }, [steps, exercise.subdivision, exercise.tone])

  const mastered = usePractice((s) => Boolean(s.mastered[exercise.id]))
  const done = mastered || isDone(exercise, settings.progressionBpms, {})
  const activeIndex = stepAt(myTick, exercise.subdivision, steps.length)
  const { prev, next } = leadSiblings(exercise)
  const [from, to] = useMemo(() => neckWindow(steps), [steps])

  const dots: Dot[] = useMemo(() => {
    const list: Dot[] = uniquePositions(steps).map((p) => {
      const pc = pcAt(p)
      return {
        ...p,
        kind: root !== undefined && pc === root ? "root" : "scale",
        label: root !== undefined ? intervalLabel(pc, root) : undefined,
      }
    })
    const current = activeIndex >= 0 ? steps[activeIndex] : null
    if (current) list.push({ string: current.string, fret: current.fret, kind: "active", label: String(current.fret) })
    return list
  }, [steps, root, activeIndex])

  const stageLabel = myTick?.isCountIn
    ? `Contagem ${myTick.beat + 1}`
    : myTick
      ? `Volta ${Math.floor(myTick.absoluteBeat / (barsPerLoop * 4)) + 1}${myTick.muted ? " · sem clique" : ""}`
      : "Pronto para começar"

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 md:px-10 md:py-12">
      <header className="flex flex-col gap-4">
        <Button variant="ghost" asChild className="w-fit text-muted-foreground">
          <Link to={`/solo?aba=${exercise.area}`}>
            <ArrowLeftIcon data-icon="inline-start" />
            {track.name}
          </Link>
        </Button>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-3 font-display text-xl font-bold text-primary">
              Nível {level.level}: {level.title}
              <StageBadge stage={exercise.stage} className="font-sans" />
            </p>
            <h1 className="font-display text-5xl font-extrabold tracking-tight md:text-6xl">{exercise.title}</h1>
            <p className="mt-2 max-w-[62ch] text-muted-foreground">{exercise.goal}</p>
            <ul aria-label="Características" className="mt-3 flex flex-wrap gap-2 text-sm">
              <li className="rounded-full border border-border bg-card/70 px-3 py-1">
                <span className="font-semibold">{SUBDIVISION_NAMES[exercise.subdivision]}</span> ({exercise.subdivision}{" "}
                {exercise.subdivision === 1 ? "nota" : "notas"} por tempo)
              </li>
              {exercise.scaleLabel && (
                <li className="rounded-full border border-border bg-card/70 px-3 py-1">{exercise.scaleLabel}</li>
              )}
              {root !== undefined && (
                <li className="rounded-full border border-border bg-card/70 px-3 py-1">
                  Tônica: <span className="font-semibold">{portugueseName(noteName(root))}</span>
                </li>
              )}
              {exercise.tone === "drive" && (
                <li className="rounded-full border border-primary/50 bg-primary/10 px-3 py-1 font-semibold text-primary">
                  Com drive
                </li>
              )}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={done ? "secondary" : "outline"}
              aria-pressed={mastered}
              onClick={() => usePractice.getState().setMastered(exercise.id, !mastered)}
              className={cn(done && "text-in-tune")}
            >
              {done ? <CheckCircle2Icon data-icon="inline-start" /> : <MusicIcon data-icon="inline-start" />}
              {done ? (mastered ? "Dominado" : "Meta alcançada") : "Dominei"}
            </Button>
            <Button variant="outline" onClick={() => setFocus(true)}>
              <Maximize2Icon data-icon="inline-start" />
              Modo foco
            </Button>
            <nav aria-label="Outros exercícios" className="flex gap-2">
              <NavButton id={prev?.id} direction="prev" />
              <NavButton id={next?.id} direction="next" />
            </nav>
          </div>
        </div>
      </header>

      <section
        aria-label="Controles"
        className="flex flex-wrap items-end gap-x-8 gap-y-5 rounded-3xl border border-border bg-card/60 p-5 md:p-6"
      >
        <Button
          size="lg"
          onClick={toggle}
          className={cn("h-12 min-w-36 rounded-full text-base", active && "bg-secondary text-foreground hover:bg-secondary/80")}
        >
          {active ? <SquareIcon data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}
          {active ? "Parar" : "Praticar"}
        </Button>

        <div className="flex flex-col gap-1">
          <div className="flex items-end gap-2">
            <Stepper label="Andamento" suffix="BPM" value={bpm} min={BPM_MIN} max={BPM_MAX} onChange={setBpm} />
            <Button variant="secondary" className="h-10" onClick={tap} aria-label="Tap tempo: toque no ritmo">
              <HandIcon data-icon="inline-start" />
              Tap{count > 1 ? ` ×${count}` : ""}
            </Button>
          </div>
          <span className={cn("text-xs text-muted-foreground", bpm >= exercise.bpm.goal && "font-semibold text-in-tune")}>
            {bpm >= exercise.bpm.goal ? `Meta de ${exercise.bpm.goal} BPM alcançada` : `Meta: ${exercise.bpm.goal} BPM`}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <Label id="lcount">Contagem</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="lcount"
            value={String(settings.countInBars)}
            onValueChange={(v) => v && settings.set({ countInBars: Number(v) as 0 | 1 | 2 })}
          >
            <ToggleGroupItem value="0" className="h-10 px-3">Sem</ToggleGroupItem>
            <ToggleGroupItem value="1" className="h-10 px-3">1 compasso</ToggleGroupItem>
            <ToggleGroupItem value="2" className="h-10 px-3">2 compassos</ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2">
          <Label id="lsound">Som</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="lsound"
            value={settings.leadPlayback}
            onValueChange={(v) => v && settings.set({ leadPlayback: v as LeadPlayback })}
          >
            <ToggleGroupItem value="junto" className="h-10 px-3">App toca junto</ToggleGroupItem>
            <ToggleGroupItem value="clique" className="h-10 px-3">Só o clique</ToggleGroupItem>
          </ToggleGroup>
        </div>

        {exercise.movable && exercise.root !== undefined && (
          <KeySelect
            tonic
            original={noteName(exercise.root)}
            delta={delta}
            onChange={(d) => useSettings.getState().setProgressionKey(exercise.id, d)}
          />
        )}

        <div className="w-full border-t border-border pt-5">
          <TrainingOptions goal={exercise.bpm.goal} />
        </div>
      </section>

      <section aria-labelledby="tab-title" className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="tab-title" className="font-display text-2xl font-bold">
            Tablatura
          </h2>
          <BeatLights beatsPerBar={4} accents={ACCENTS} accentEnabled={settings.accent} tick={myTick} size="md" />
          <span aria-live="polite" className="font-display text-2xl font-bold text-muted-foreground">
            {stageLabel}
          </span>
        </div>
        <TabView steps={steps} subdivision={exercise.subdivision} activeIndex={activeIndex} />
        <TabLegend steps={steps} />
      </section>

      <section aria-labelledby="braco-title" className="flex flex-col gap-4 rounded-3xl border border-border bg-card/60 p-5 md:p-6">
        <h2 id="braco-title" className="font-display text-2xl font-bold">
          No braço
        </h2>
        <div className="overflow-x-auto">
          <Fretboard
            from={from}
            to={to}
            dots={dots}
            label={`Notas do exercício ${exercise.title} no braço da guitarra.`}
            className="min-w-[640px]"
          />
        </div>
        <FretboardLegend
          kinds={[
            ...(root !== undefined ? [{ kind: "root" as const, text: "Tônica" }] : []),
            { kind: "scale", text: root !== undefined ? "Notas do exercício (com o grau)" : "Notas do exercício" },
            { kind: "active", text: "Nota tocando agora" },
          ]}
        />
      </section>

      <Shortcuts />

      {focus && (
        <LeadFocus
          title={exercise.title}
          steps={steps}
          subdivision={exercise.subdivision}
          activeIndex={activeIndex}
          tick={myTick}
          accentEnabled={settings.accent}
          active={active}
          bpm={bpm}
          stageLabel={stageLabel}
          onToggle={toggle}
          onClose={closeFocus}
        />
      )}
    </div>
  )
}

function NavButton({ id, direction }: { id?: string; direction: "prev" | "next" }) {
  const label = direction === "prev" ? "Anterior" : "Próximo"
  const content =
    direction === "prev" ? (
      <>
        <ChevronLeftIcon data-icon="inline-start" />
        {label}
      </>
    ) : (
      <>
        {label}
        <ChevronRightIcon data-icon="inline-end" />
      </>
    )
  if (!id)
    return (
      <Button variant="outline" disabled>
        {content}
      </Button>
    )
  return (
    <Button variant="outline" asChild>
      <Link to={`/solo/${id}`}>{content}</Link>
    </Button>
  )
}

function LeadFocus({
  title,
  steps,
  subdivision,
  activeIndex,
  tick,
  accentEnabled,
  active,
  bpm,
  stageLabel,
  onToggle,
  onClose,
}: {
  title: string
  steps: LeadStep[]
  subdivision: number
  activeIndex: number
  tick: TickEvent | null
  accentEnabled: boolean
  active: boolean
  bpm: number
  stageLabel: string
  onToggle: () => void
  onClose: () => void
}) {
  useEffect(() => {
    const root = document.documentElement
    root.requestFullscreen?.().catch(() => {})
    const onChange = () => {
      if (!document.fullscreenElement) onClose()
    }
    document.addEventListener("fullscreenchange", onChange)
    return () => {
      document.removeEventListener("fullscreenchange", onChange)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Modo foco: ${title}`}
      className="wood-grain fixed inset-0 z-50 flex flex-col gap-6 bg-background p-6 md:p-10"
    >
      <div className="flex items-center justify-between gap-4">
        <span className="font-display text-3xl font-bold">{title}</span>
        <BeatLights beatsPerBar={4} accents={ACCENTS} accentEnabled={accentEnabled} tick={tick} />
        <Button variant="ghost" size="icon-lg" onClick={onClose} aria-label="Sair do modo foco">
          <XIcon />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        <TabView steps={steps} subdivision={subdivision} activeIndex={activeIndex} bars={2} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <span className="font-display text-2xl font-bold text-muted-foreground">{stageLabel}</span>
        <span className="font-display text-4xl font-extrabold tabular-nums">
          {bpm} <span className="font-sans text-base font-medium text-muted-foreground">BPM</span>
        </span>
        <Button
          size="lg"
          onClick={onToggle}
          className={cn("h-14 min-w-40 rounded-full text-lg", active && "bg-secondary text-foreground hover:bg-secondary/80")}
        >
          {active ? <SquareIcon data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}
          {active ? "Parar" : "Praticar"}
        </Button>
      </div>
    </div>
  )
}
