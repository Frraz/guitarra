import { useCallback, useEffect, useMemo, useState } from "react"
import { Navigate, useNavigate, useParams } from "react-router"

import {
  Chip,
  Field,
  Page,
  Panel,
  SectionHeader,
} from "@/components/layout/Page"
import {
  ConsoleGroup,
  PlayerHeader,
  StageGlow,
  StudioGrid,
} from "@/components/practice/PlayerLayout"
import { KeySelect, TrainingOptions } from "@/components/practice/PracticeTools"
import {
  FocusFooter,
  FocusStage,
  MasteryButton,
  PrevNextNav,
  ShortcutsHint,
  TransportDock,
} from "@/components/practice/Transport"
import { Segmented } from "@/components/ui/segmented"
import { getAudioContext } from "@/lib/audio/audio-context"
import { schedulePick } from "@/lib/audio/pluck"
import { intervalLabel, mod12 } from "@/lib/music/scales"
import { portugueseName } from "@/lib/music/notes"
import { useTransportHotkeys } from "@/hooks/use-transport-hotkeys"
import { noteName } from "@/features/chords/shapes"
import { BeatLights } from "@/features/metronome/BeatLights"
import { useTapTempo } from "@/features/metronome/BpmControl"
import { metronome, type TickEvent } from "@/features/metronome/engine"
import {
  progressionBpm,
  setProgressionContext,
  stopTransport,
  toggleTransport,
  useTransport,
} from "@/features/metronome/transport"
import { clampBpm, useSettings, type LeadPlayback } from "@/stores/settings"
import { isDone, usePractice } from "@/stores/practice"

import { Fretboard, FretboardLegend, type Dot } from "./Fretboard"
import { fretSpan, pcAt } from "./fretboard"
import {
  getLeadExercise,
  leadNoteSound,
  leadSiblings,
  leadStepsInKey,
  leadTrackOf,
  uniquePositions,
} from "./library"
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
  return (
    (((tick.absoluteBeat * subdivision + tick.sub) % length) + length) % length
  )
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
  const { steps } = useMemo(
    () => leadStepsInKey(exercise, delta),
    [exercise, delta]
  )
  const root =
    exercise.root === undefined ? undefined : mod12(exercise.root + delta)
  const barsPerLoop = steps.length / (4 * exercise.subdivision)

  const bpm = progressionBpm(settings, {
    id: exercise.id,
    defaultBpm: exercise.bpm.start,
  })
  const setBpm = useCallback(
    (value: number) =>
      useSettings.getState().setProgressionBpm(exercise.id, value),
    [exercise.id]
  )
  const { tap, count } = useTapTempo(setBpm)
  const toggle = useCallback(() => toggleTransport("solo"), [])
  const closeFocus = useCallback(() => setFocus(false), [])
  const navigate = useNavigate()
  const { prev, next } = leadSiblings(exercise)

  useTransportHotkeys({
    onToggle: toggle,
    onBpmDelta: (d) =>
      setBpm(
        clampBpm(
          progressionBpm(useSettings.getState(), {
            id: exercise.id,
            defaultBpm: exercise.bpm.start,
          }) + d
        )
      ),
    onTap: tap,
    onEscape: closeFocus,
    onFocusMode: () => setFocus((f) => !f),
    onPrev: () => prev && navigate(`/solo/${prev.id}`),
    onNext: () => next && navigate(`/solo/${next.id}`),
  })

  useEffect(() => {
    setProgressionContext({
      id: exercise.id,
      title: exercise.title,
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
  }, [
    exercise.id,
    exercise.title,
    exercise.bpm.start,
    exercise.bpm.goal,
    exercise.subdivision,
    barsPerLoop,
  ])

  // as notas soam no tempo exato, junto com o clique
  useEffect(() => {
    return metronome.onSchedule((e: TickEvent) => {
      const st = useSettings.getState()
      if (
        st.leadPlayback !== "junto" ||
        e.isCountIn ||
        useTransport.getState().owner !== "solo"
      )
        return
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
    if (current)
      list.push({
        string: current.string,
        fret: current.fret,
        kind: "active",
        label: String(current.fret),
      })
    return list
  }, [steps, root, activeIndex])

  const stageLabel = myTick?.isCountIn
    ? `Contagem ${myTick.beat + 1}`
    : myTick
      ? `Volta ${Math.floor(myTick.absoluteBeat / (barsPerLoop * 4)) + 1}${myTick.muted ? ", sem clique" : ""}`
      : "Pronto para começar"

  return (
    <Page width="studio" density="tight">
      <PlayerHeader
        back={{ href: `/solo?aba=${exercise.area}`, label: track.name }}
        level={{
          level: level.level,
          title: level.title,
          stage: exercise.stage,
        }}
        title={exercise.title}
        goal={exercise.goal}
        chips={
          <>
            <li>
              <Chip>
                <span className="font-semibold">
                  {SUBDIVISION_NAMES[exercise.subdivision]}
                </span>
                <span className="text-muted-foreground">
                  ({exercise.subdivision}{" "}
                  {exercise.subdivision === 1 ? "nota" : "notas"} por tempo)
                </span>
              </Chip>
            </li>
            {exercise.scaleLabel && (
              <li>
                <Chip>{exercise.scaleLabel}</Chip>
              </li>
            )}
            {root !== undefined && (
              <li>
                <Chip>
                  Tônica{" "}
                  <span className="font-semibold">
                    {portugueseName(noteName(root))}
                  </span>
                </Chip>
              </li>
            )}
            {exercise.tone === "drive" && (
              <li>
                <Chip tone="accent">Com drive</Chip>
              </li>
            )}
          </>
        }
        actions={
          <>
            <MasteryButton
              id={exercise.id}
              done={done}
              title={exercise.title}
            />
            <PrevNextNav
              label="Outros exercícios"
              prevHref={prev && `/solo/${prev.id}`}
              nextHref={next && `/solo/${next.id}`}
            />
          </>
        }
      />

      <StudioGrid
        stage={
          <>
            <Panel
              tone="raised"
              pad="lg"
              aria-labelledby="tab-title"
              className="relative isolate flex flex-col gap-6 overflow-hidden"
            >
              <StageGlow owner="solo" className="inset-x-[20%] -top-24 h-64" />
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 id="tab-title" className="font-display text-2xl font-bold">
                  Tablatura
                </h2>
                <BeatLights
                  beatsPerBar={4}
                  accents={ACCENTS}
                  accentEnabled={settings.accent}
                  tick={myTick}
                  size="md"
                />
                <span
                  aria-live="polite"
                  className="font-display text-2xl font-bold text-muted-foreground"
                >
                  {stageLabel}
                </span>
              </div>
              <TabView
                steps={steps}
                subdivision={exercise.subdivision}
                activeIndex={activeIndex}
              />
              <TabLegend steps={steps} />
            </Panel>

            <Panel
              aria-labelledby="braco-title"
              className="flex flex-col gap-4"
            >
              <SectionHeader id="braco-title" title="No braço" size="sm" />
              <div className="-mx-1 overflow-x-auto px-1">
                <Fretboard
                  from={from}
                  to={to}
                  dots={dots}
                  label={`Notas do exercício ${exercise.title} no braço da guitarra.`}
                  className="min-w-[38rem] lg:min-w-0"
                />
              </div>
              <FretboardLegend
                kinds={[
                  ...(root !== undefined
                    ? [{ kind: "root" as const, text: "Tônica" }]
                    : []),
                  {
                    kind: "scale",
                    text:
                      root !== undefined
                        ? "Notas do exercício (com o grau)"
                        : "Notas do exercício",
                  },
                  { kind: "active", text: "Nota tocando agora" },
                ]}
              />
            </Panel>
          </>
        }
        console={
          <>
            <ConsoleGroup title="Som">
              <Field label="O que toca">
                {(id) => (
                  <Segmented
                    aria-labelledby={id}
                    value={settings.leadPlayback}
                    onValueChange={(v) =>
                      settings.set({ leadPlayback: v as LeadPlayback })
                    }
                    options={[
                      { value: "junto", label: "App toca junto" },
                      { value: "clique", label: "Só o clique" },
                    ]}
                  />
                )}
              </Field>
              <Field label="Contagem antes de começar">
                {(id) => (
                  <Segmented
                    aria-labelledby={id}
                    value={String(settings.countInBars)}
                    onValueChange={(v) =>
                      settings.set({ countInBars: Number(v) as 0 | 1 | 2 })
                    }
                    options={[
                      { value: "0", label: "Sem contagem" },
                      { value: "1", label: "1 compasso" },
                      { value: "2", label: "2 compassos" },
                    ]}
                  />
                )}
              </Field>
              {exercise.movable && exercise.root !== undefined && (
                <KeySelect
                  tonic
                  original={noteName(exercise.root)}
                  delta={delta}
                  onChange={(d) =>
                    useSettings.getState().setProgressionKey(exercise.id, d)
                  }
                />
              )}
            </ConsoleGroup>
            <ConsoleGroup title="Treino">
              <TrainingOptions goal={exercise.bpm.goal} />
            </ConsoleGroup>
          </>
        }
      />

      <ShortcutsHint extra />

      <TransportDock
        owner="solo"
        active={active}
        onToggle={toggle}
        bpm={bpm}
        onBpm={setBpm}
        onTap={tap}
        tapCount={count}
        start={exercise.bpm.start}
        goal={exercise.bpm.goal}
        status={stageLabel}
        onFocusMode={() => setFocus(true)}
      />

      <FocusStage
        open={focus}
        onClose={closeFocus}
        title={exercise.title}
        header={
          <BeatLights
            beatsPerBar={4}
            accents={ACCENTS}
            accentEnabled={settings.accent}
            tick={myTick}
          />
        }
        footer={
          <FocusFooter
            status={stageLabel}
            bpm={bpm}
            active={active}
            onToggle={toggle}
            owner="solo"
          />
        }
      >
        <div className="flex min-h-0 flex-1 flex-col justify-center">
          <TabView
            steps={steps}
            subdivision={exercise.subdivision}
            activeIndex={activeIndex}
            bars={2}
          />
        </div>
      </FocusStage>
    </Page>
  )
}
