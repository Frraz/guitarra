import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, Navigate, useNavigate, useParams } from "react-router"
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  GaugeIcon,
  HandIcon,
  Maximize2Icon,
  MusicIcon,
  PencilIcon,
  PlayIcon,
  SquareIcon,
  Trash2Icon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react"

import { ChordCard } from "@/components/chord/ChordCard"
import { KeySelect, keyLabel, StageBadge, TrainingOptions } from "@/components/practice/PracticeTools"
import { Stepper } from "@/components/Stepper"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { getAudioContext } from "@/lib/audio/audio-context"
import { schedulePick, scheduleStrum } from "@/lib/audio/pluck"
import { useTransportHotkeys } from "@/hooks/use-transport-hotkeys"
import { getChord, prettySymbol } from "@/features/chords/catalog"
import { progressionInTuning } from "@/features/chords/retune"
import { noteName } from "@/features/chords/shapes"
import { capoSuggestion, spellForKey, transposeMeasures } from "@/features/chords/transpose"
import { getTuning } from "@/features/tuner/tunings"
import { QUALITY_FORMULA, type Chord, type ChordTuning } from "@/features/chords/chords"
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
import { BPM_MAX, BPM_MIN, clampBpm, useSettings, type GuitarSound } from "@/stores/settings"
import { isDone, usePractice } from "@/stores/practice"
import { degreeOf, transposeKey } from "@/lib/music/harmony"
import { intervalLabel, mod12, SCALES, scalePitchClasses } from "@/lib/music/scales"
import { Fretboard, FretboardLegend, type Dot } from "@/features/solo/Fretboard"
import { pcAt, scaleOnNeck } from "@/features/solo/fretboard"

import { listHref, siblings, useProgression } from "./library"
import { GuitarTuningSelect, tuningNotes } from "./GuitarTuningSelect"
import { deleteMyProgression, useMyProgressions } from "./my-progressions"
import { getPattern, measureSteps, meterOf, METERS, stepIndexAt, type Meter, type Step } from "./patterns"
import { PatternLegend, PatternRow } from "./PatternRow"
import { measureSymbols, uniqueChords, type Progression } from "./progressions"
import { buildTimeline, positionAt, type Timeline } from "./timeline"
import { soundForStep } from "./step-sound"
import { levelOf, trackOf } from "./trilhas"

export function ProgressionPlayer() {
  const { id } = useParams()
  const { progression, loading } = useProgression(id)
  if (loading) return <p className="p-10 text-muted-foreground">Carregando…</p>
  if (!progression) return <Navigate to="/progressoes" replace />
  return <Player key={progression.id} progression={progression} />
}

/** Passos da levada para cada compasso da progressão. */
function stepsByMeasure(timeline: Timeline, progression: Progression): Step[][] {
  const pattern = getPattern(progression.patternId)
  return progression.measures.map((_, m) =>
    measureSteps(
      pattern,
      timeline.events.filter((e) => e.measureIndex === m),
      timeline.beatsPerMeasure
    )
  )
}

function Player({ progression: original }: { progression: Progression }) {
  const navigate = useNavigate()
  // tom escolhido: os acordes são trocados por outros do catálogo, `keyDelta` semitons acima/abaixo
  const keyDelta = useSettings((s) => (original.key ? (s.progressionKeys[original.id] ?? 0) : 0))
  const progression = useMemo(
    () =>
      keyDelta === 0
        ? original
        : {
            ...original,
            measures: transposeMeasures(original.measures, keyDelta, original.tuning as ChordTuning),
            key: original.key && transposeKey(original.key, keyDelta),
            scale: original.scale && { ...original.scale, root: mod12(original.scale.root + keyDelta) },
          },
    [original, keyDelta]
  )
  const capo = useMemo(
    () => (keyDelta === 0 ? null : capoSuggestion(original.measures, keyDelta, original.tuning as ChordTuning)),
    [original, keyDelta]
  )
  const meter = meterOf(progression)
  const meterInfo = METERS[meter]
  const beatsPerBar = meterInfo.beatsPerBar
  const timeline = useMemo(() => buildTimeline(progression.measures, beatsPerBar), [progression, beatsPerBar])
  const pattern = getPattern(progression.patternId)
  const steps = useMemo(() => stepsByMeasure(timeline, progression), [timeline, progression])
  const settings = useSettings()
  const mine = useMyProgressions((s) => s.items)
  const { playing, owner, tick } = useTransport()
  const active = playing && owner === "progression"
  const myTick = active ? tick : null
  const [focus, setFocus] = useState(false)

  const bpm = progressionBpm(settings, { id: progression.id, defaultBpm: progression.bpm.start })
  const setBpm = useCallback(
    (value: number) => useSettings.getState().setProgressionBpm(progression.id, value),
    [progression.id]
  )

  // afinação escolhida para a guitarra → acordes convertidos (mesmo desenho)
  const tuningState = useMemo(
    () => progressionInTuning(progression, settings.practiceTuning),
    [progression, settings.practiceTuning]
  )
  // grafia conforme o tom que soa (na afinação escolhida)
  const soundingKey = progression.key && transposeKey(progression.key, tuningState.retuned.delta)
  const retunedChordOf = tuningState.retuned.chordOf
  const chordOf = useCallback((id: string) => spellForKey(retunedChordOf(id), soundingKey), [retunedChordOf, soundingKey])
  const tuning = getTuning(tuningState.retuned.tuningId)

  const position = myTick && !myTick.isCountIn ? positionAt(timeline, myTick.absoluteBeat) : null
  const events = timeline.events
  const currentIndex = position?.eventIndex ?? 0
  const nextIndex = position?.nextIndex ?? 1 % events.length
  const current = chordOf(events[currentIndex].chord)
  const next = chordOf(events[nextIndex].chord)
  const changeSoon = position !== null && position.beatsLeft === 1 && events.length > 1
  const currentMeasure = events[currentIndex].measureIndex
  const activeStep =
    position && myTick ? stepIndexAt(myTick.absoluteBeat, myTick.sub, pattern.subdivision, beatsPerBar) : -1

  const { tap, count } = useTapTempo(setBpm)
  const toggle = useCallback(() => toggleTransport("progression"), [])
  const closeFocus = useCallback(() => setFocus(false), [setFocus])

  useTransportHotkeys({
    onToggle: toggle,
    onBpmDelta: (d) =>
      setBpm(clampBpm(progressionBpm(useSettings.getState(), { id: progression.id, defaultBpm: progression.bpm.start }) + d)),
    onTap: tap,
    onEscape: closeFocus,
  })

  // informa o transporte qual progressão está aberta; ao sair, para
  useEffect(() => {
    setProgressionContext({
      id: progression.id,
      defaultBpm: progression.bpm.start,
      subdivision: pattern.subdivision,
      beatsPerBar,
      accents: METERS[meter].accents,
      goal: progression.bpm.goal,
      barsPerLoop: progression.measures.length,
    })
    return () => {
      stopTransport("progression")
      setProgressionContext(null)
    }
  }, [progression.id, progression.bpm.start, progression.bpm.goal, progression.measures.length, pattern.subdivision, beatsPerBar, meter])

  // lembra a última progressão aberta (tela inicial: "continuar de onde parou")
  useEffect(() => usePractice.getState().setLastProgression(progression.id), [progression.id])
  const mastered = usePractice((s) => Boolean(s.mastered[progression.id]))
  const done = mastered || isDone(progression, settings.progressionBpms, {})

  // som da guitarra, agendado no tempo exato junto com o clique
  useEffect(() => {
    // dedilhado: as notas ficam soando até a troca de acorde
    let lastPickEvent = -1
    return metronome.onSchedule((e: TickEvent) => {
      const st = useSettings.getState()
      const mode: GuitarSound = st.guitarSound
      if (mode === "off" || e.isCountIn || useTransport.getState().owner !== "progression") return
      const pos = positionAt(timeline, e.absoluteBeat)
      const event = timeline.events[pos.eventIndex]
      let step: Step
      if (mode === "troca") {
        if (e.sub !== 0 || pos.beatInChord !== 0) return
        step = "x"
      } else {
        step = steps[event.measureIndex][stepIndexAt(e.absoluteBeat, e.sub, pattern.subdivision, beatsPerBar)] ?? "-"
      }
      const chord = chordOf(event.chord)
      const sound = soundForStep(step, chord, st.a4)
      if (!sound) return
      const distorted = progression.tone ? progression.tone === "drive" : chord.quality === "power"
      const ctx = getAudioContext()
      if (sound.kind === "pinch") {
        // dedos juntos: as notas saem quase ao mesmo tempo e continuam soando
        sound.frequencies.forEach((f, i) =>
          schedulePick(ctx, f, {
            when: e.time + i * 0.004,
            volume: 0.36,
            distorted,
            group: "guitarra",
            chokeFirst: i === 0 && lastPickEvent !== pos.eventIndex,
          })
        )
        lastPickEvent = pos.eventIndex
        return
      }
      if (sound.kind === "pick") {
        schedulePick(ctx, sound.frequency, {
          when: e.time,
          distorted,
          group: "guitarra",
          chokeFirst: lastPickEvent !== pos.eventIndex,
        })
        lastPickEvent = pos.eventIndex
        return
      }
      lastPickEvent = -1
      scheduleStrum(ctx, sound.frequencies, {
        when: e.time,
        palmMute: sound.palmMute,
        dead: sound.dead,
        direction: sound.direction,
        distorted,
        group: "guitarra",
        volume: sound.accent ? (distorted ? 0.62 : 0.58) : undefined,
      })
    })
  }, [timeline, steps, pattern.subdivision, beatsPerBar, chordOf, progression.tone])

  const { prev, next: nextProgression } = siblings(progression, mine)
  const level = levelOf(progression)
  const track = trackOf(progression)
  const isMine = progression.collection === "minhas"

  const stageLabel = myTick?.isCountIn
    ? `Contagem ${myTick.beat + 1}`
    : position
      ? `Volta ${position.loop + 1}${myTick?.muted ? " · sem clique" : ""}`
      : "Pronto para começar"
  const degreeFor = (id: string) => (progression.key && settings.showDegrees ? degreeOf(getChord(id), progression.key) : null)

  const remove = async () => {
    await deleteMyProgression(progression.id)
    navigate("/progressoes?aba=minhas", { replace: true })
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 md:px-10 md:py-12">
      {/* cabeçalho */}
      <header className="flex flex-col gap-4">
        <Button variant="ghost" asChild className="w-fit text-muted-foreground">
          <Link to={listHref(progression)}>
            <ArrowLeftIcon data-icon="inline-start" />
            {track ? track.name : "Todas as progressões"}
          </Link>
        </Button>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            {level && (
              <p className="flex flex-wrap items-center gap-3 font-display text-xl font-bold text-primary">
                Nível {level.level}: {level.title}
                <StageBadge stage={level.stage} className="font-sans" />
              </p>
            )}
            <h1 className="font-display text-5xl font-extrabold tracking-tight md:text-6xl">
              {progression.collection === "pdf" ? (
                <>
                  Progressão <span className="text-primary">{progression.id}</span>
                </>
              ) : (
                progression.title
              )}
            </h1>
            {progression.goal && <p className="mt-2 max-w-[62ch] text-muted-foreground">{progression.goal}</p>}
            {progression.styleOf && (
              <p className="mt-1 text-sm text-muted-foreground">
                No estilo de <span className="font-semibold text-foreground">{progression.styleOf.join(", ")}</span>
              </p>
            )}
            <ul aria-label="Características" className="mt-3 flex flex-wrap gap-2 text-sm">
              <li className="rounded-full border border-border bg-card/70 px-3 py-1">
                Compasso <span className="font-semibold tabular-nums">{meterInfo.label}</span>
              </li>
              {progression.key && (
                <li className="rounded-full border border-border bg-card/70 px-3 py-1">
                  Tom: <span className="font-semibold">{keyLabel(progression.key)}</span>
                  {keyDelta !== 0 && <span className="text-muted-foreground"> (original: {keyLabel(original.key!)})</span>}
                </li>
              )}
              {progression.tone === "drive" && (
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
              onClick={() => usePractice.getState().setMastered(progression.id, !mastered)}
              className={cn(done && "text-in-tune")}
            >
              {done ? <CheckCircle2Icon data-icon="inline-start" /> : <MusicIcon data-icon="inline-start" />}
              {done ? (mastered ? "Dominado" : "Meta alcançada") : "Dominei"}
            </Button>
            <Button variant="outline" onClick={() => setFocus(true)}>
              <Maximize2Icon data-icon="inline-start" />
              Modo foco
            </Button>
            {isMine ? (
              <>
                <Button variant="outline" asChild>
                  <Link to={`/progressoes/${progression.id}/editar`}>
                    <PencilIcon data-icon="inline-start" />
                    Editar
                  </Link>
                </Button>
                <DeleteButton title={progression.title} onConfirm={remove} />
              </>
            ) : (
              <Button variant="outline" asChild>
                <Link to={`/progressoes/nova?base=${original.id}`}>
                  <CopyIcon data-icon="inline-start" />
                  Copiar para as minhas
                </Link>
              </Button>
            )}
            <nav aria-label="Outras progressões" className="flex gap-2">
              <SiblingLink id={prev?.id} direction="prev" />
              <SiblingLink id={nextProgression?.id} direction="next" />
            </nav>
          </div>
        </div>
      </header>

      {tuningState.fellBack && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>Esta progressão não dá para tocar em {getTuning(settings.practiceTuning).name}</AlertTitle>
          <AlertDescription>
            Ela usa acordes abertos com a 6ª corda
            {tuningState.blocker ? ` (como o ${prettySymbol(tuningState.blocker.symbol)})` : ""}, que não funcionam numa
            afinação drop. Ela aparece na afinação original, {tuning.name}.
          </AlertDescription>
        </Alert>
      )}
      {tuning.id !== "padrao" && (
        <Alert>
          <GaugeIcon />
          <AlertTitle>
            Afinação: {tuning.name} ({tuningNotes(tuning.id)})
          </AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            {tuningState.retuned.mode === "riff"
              ? "Os power chords da 6ª corda ficam na mesma casa; os outros foram ajustados para a harmonia continuar igual."
              : "Afine a guitarra antes de praticar. Os nomes dos acordes mostram a nota que soa nesta afinação."}
            <Button variant="outline" size="sm" asChild>
              <Link to={`/afinador?afinacao=${tuning.id}`}>
                <GaugeIcon data-icon="inline-start" />
                Abrir o afinador em {tuning.name}
              </Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {capo && (
        <Alert>
          <MusicIcon />
          <AlertTitle>Prefere acordes abertos? Capotraste na casa {capo.fret}</AlertTitle>
          <AlertDescription>
            Com o capotraste na casa {capo.fret}, use os desenhos{" "}
            <span className="font-semibold text-foreground">
              {[...new Set(capo.measures.flat())].map((id) => prettySymbol(spellForKey(getChord(id), original.key).symbol)).join(", ")}
            </span>
            . O som é o mesmo do tom {keyLabel(progression.key!)}.
          </AlertDescription>
        </Alert>
      )}

      {/* transporte */}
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
          <span className={cn("text-xs text-muted-foreground", bpm >= progression.bpm.goal && "font-semibold text-in-tune")}>
            {bpm >= progression.bpm.goal
              ? `Meta de ${progression.bpm.goal} BPM alcançada`
              : `Meta: ${progression.bpm.goal} BPM`}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <Label id="pcount">Contagem</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="pcount"
            value={String(settings.countInBars)}
            onValueChange={(v) => v && settings.set({ countInBars: Number(v) as 0 | 1 | 2 })}
          >
            <ToggleGroupItem value="0" className="h-10 px-3">Sem</ToggleGroupItem>
            <ToggleGroupItem value="1" className="h-10 px-3">1 compasso</ToggleGroupItem>
            <ToggleGroupItem value="2" className="h-10 px-3">2 compassos</ToggleGroupItem>
          </ToggleGroup>
        </div>

        <GuitarTuningSelect />

        {original.key && (
          <KeySelect
            original={original.key}
            delta={keyDelta}
            onChange={(d) => useSettings.getState().setProgressionKey(original.id, d)}
          />
        )}

        <div className="flex flex-col gap-2">
          <Label id="gsound">Som da guitarra</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="gsound"
            value={settings.guitarSound}
            onValueChange={(v) => v && settings.set({ guitarSound: v as GuitarSound })}
          >
            <ToggleGroupItem value="off" className="h-10 px-3">Desligado</ToggleGroupItem>
            <ToggleGroupItem value="troca" className="h-10 px-3">Na troca</ToggleGroupItem>
            <ToggleGroupItem value="levada" className="h-10 px-3">Levada</ToggleGroupItem>
          </ToggleGroup>
        </div>

        {progression.key && (
          <div className="flex items-center gap-2.5 self-center pt-6">
            <Switch
              id="graus"
              checked={settings.showDegrees}
              onCheckedChange={(v) => settings.set({ showDegrees: v })}
            />
            <Label htmlFor="graus">Mostrar graus</Label>
          </div>
        )}

        <div className="w-full border-t border-border pt-5">
          <TrainingOptions goal={progression.bpm.goal} />
        </div>
      </section>

      {/* levada */}
      <section aria-labelledby="levada-title" className="flex flex-col gap-3 rounded-3xl border border-border bg-card/60 p-5 md:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="levada-title" className="font-display text-2xl font-bold">
            Levada: {pattern.name}
          </h2>
          <p className="text-sm text-muted-foreground">{pattern.description}</p>
        </div>
        <PatternRow
          steps={steps[currentMeasure]}
          subdivision={pattern.subdivision}
          activeIndex={activeStep}
          meter={meter}
          pendulum={pattern.pendulum}
        />
        <PatternLegend steps={steps.flat()} pendulum={pattern.pendulum} />
      </section>

      {/* palco: acorde atual + próximo */}
      <section aria-label="Acorde atual" className="flex flex-col gap-6 rounded-3xl border border-border bg-card p-5 md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <BeatLights beatsPerBar={beatsPerBar} accents={meterInfo.accents} accentEnabled={settings.accent} tick={myTick} size="md" />
          <span aria-live="polite" className="font-display text-2xl font-bold text-muted-foreground">
            {stageLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-start justify-center gap-x-14 gap-y-6">
          <div className="flex w-72 flex-col items-center gap-2">
            <span className="text-sm font-semibold text-primary">Agora</span>
            <ChordCard chord={current} size="xl" showPosition highlight={active && !myTick?.isCountIn} />
          </div>
          <div className="flex w-52 flex-col items-center gap-2">
            <span className={cn("text-sm font-semibold text-muted-foreground", changeSoon && "text-primary")}>
              {position ? (changeSoon ? "Prepare a troca" : `Próximo em ${position.beatsLeft} tempos`) : "Depois"}
            </span>
            <ChordCard chord={next} size="lg" dimmed={!changeSoon} highlight={changeSoon} className="w-full" />
          </div>
        </div>

        <MeasureStrip timeline={timeline} position={position} chordOf={chordOf} degreeFor={degreeFor} />
      </section>

      {progression.scale && (
        <ScalePanel
          scale={progression.scale}
          chord={spellForKey(getChord(events[currentIndex].chord), progression.key)}
          playing={position !== null}
        />
      )}

      <section aria-labelledby="chords-title" className="flex flex-col gap-4">
        <h2 id="chords-title" className="font-display text-3xl font-bold">
          Acordes desta progressão
        </h2>
        <div className="flex flex-wrap gap-4">
          {uniqueChords(progression).map((id) => (
            <ChordCard key={id} chord={chordOf(id)} size="md" playable showPosition className="w-44" />
          ))}
        </div>
      </section>

      <Shortcuts />

      {focus && (
        <FocusMode
          title={progression.collection === "pdf" ? `Progressão ${progression.id}` : progression.title}
          current={current}
          next={next}
          changeSoon={changeSoon}
          tick={myTick}
          accentEnabled={settings.accent}
          active={active}
          bpm={bpm}
          stageLabel={stageLabel}
          steps={steps[currentMeasure]}
          subdivision={pattern.subdivision}
          activeStep={activeStep}
          meter={meter}
          pendulum={pattern.pendulum}
          onToggle={toggle}
          onClose={closeFocus}
        />
      )}
    </div>
  )
}

function DeleteButton({ title, onConfirm }: { title: string; onConfirm: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null)
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline">
          <Trash2Icon data-icon="inline-start" />
          Excluir
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir "{title}"?</AlertDialogTitle>
          <AlertDialogDescription>
            A progressão sai da lista e do arquivo dados/minhas-progressoes.json. Não dá para desfazer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={(event) => {
              event.preventDefault()
              onConfirm().catch((e: Error) => setError(e.message))
            }}
          >
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Botão para a progressão anterior/seguinte (desabilitado nas pontas). */
function SiblingLink({ id, direction }: { id?: string; direction: "prev" | "next" }) {
  const label = direction === "prev" ? "Anterior" : "Próxima"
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
  if (id === undefined) {
    return (
      <Button variant="outline" disabled>
        {content}
      </Button>
    )
  }
  return (
    <Button variant="outline" asChild>
      <Link to={`/progressoes/${id}`}>{content}</Link>
    </Button>
  )
}

/** Compassos da progressão com o acorde e o tempo atuais marcados. */
function MeasureStrip({
  timeline,
  position,
  chordOf,
  degreeFor,
}: {
  timeline: Timeline
  position: ReturnType<typeof positionAt> | null
  chordOf: (id: string) => Chord
  /** grau do acorde no tom ("IV", "vi"…), ou null para não mostrar */
  degreeFor: (id: string) => string | null
}) {
  const measures = new Map<number, typeof timeline.events>()
  timeline.events.forEach((e) => measures.set(e.measureIndex, [...(measures.get(e.measureIndex) ?? []), e]))
  const beat = position?.beatInProgression ?? -1

  return (
    <section
      aria-label="Compassos"
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${Math.min(measures.size, 4)}, minmax(0, 1fr))` }}
    >
      {[...measures.entries()].map(([m, events]) => {
        const start = m * timeline.beatsPerMeasure
        const symbols = measureSymbols(
          events.map((e) => e.chord),
          chordOf
        )
        return (
          <div key={m} className="flex flex-col gap-2 rounded-xl border border-border bg-card/70 p-3">
            <span className="text-xs text-muted-foreground">Compasso {m + 1}</span>
            <div className="flex gap-1.5">
              {events.map((e, i) => {
                const on = position && timeline.events[position.eventIndex] === e
                const degree = degreeFor(e.chord)
                return (
                  <span
                    key={e.startBeat}
                    style={{ flexGrow: e.beats }}
                    className={cn(
                      "flex basis-0 flex-col items-center rounded-lg py-1.5 text-center font-display text-3xl font-bold transition-colors duration-100",
                      on ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                    )}
                  >
                    {symbols[i]}
                    {degree && (
                      <span className={cn("font-sans text-sm font-bold", on ? "text-primary-foreground/80" : "text-primary")}>
                        {degree}
                      </span>
                    )}
                  </span>
                )
              })}
            </div>
            <div className="flex gap-1" aria-hidden>
              {Array.from({ length: timeline.beatsPerMeasure }, (_, b) => (
                <span
                  key={b}
                  className={cn(
                    "h-1.5 flex-1 rounded-full bg-muted transition-colors duration-75",
                    start + b === beat && "bg-primary",
                    start + b < beat && "bg-primary/35"
                  )}
                />
              ))}
            </div>
          </div>
        )
      })}
    </section>
  )
}

function FocusMode({
  title,
  current,
  next,
  changeSoon,
  tick,
  accentEnabled,
  active,
  bpm,
  stageLabel,
  steps,
  subdivision,
  activeStep,
  meter,
  pendulum,
  onToggle,
  onClose,
}: {
  title: string
  current: Chord
  next: Chord
  changeSoon: boolean
  tick: TickEvent | null
  accentEnabled: boolean
  active: boolean
  bpm: number
  stageLabel: string
  steps: Step[]
  subdivision: number
  activeStep: number
  meter: Meter
  pendulum: boolean
  onToggle: () => void
  onClose: () => void
}) {
  // tela cheia do navegador enquanto o modo foco está aberto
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
      className="wood-grain fixed inset-0 z-50 flex flex-col bg-background p-6 md:p-10"
    >
      <div className="flex items-center justify-between gap-4">
        <span className="font-display text-3xl font-bold">{title}</span>
        <BeatLights
          beatsPerBar={METERS[meter].beatsPerBar}
          accents={METERS[meter].accents}
          accentEnabled={accentEnabled}
          tick={tick}
        />
        <Button variant="ghost" size="icon-lg" onClick={onClose} aria-label="Sair do modo foco">
          <XIcon />
        </Button>
      </div>

      <div className="grid min-h-0 flex-1 items-center gap-10 py-6 md:grid-cols-[1.6fr_1fr]">
        <div className="flex h-full min-h-0 flex-col items-center justify-center">
          <ChordCard
            chord={current}
            size="xl"
            showPosition
            highlight={active && !tick?.isCountIn}
            className="w-full max-w-md [&_svg]:max-h-[46vh]"
          />
        </div>
        <div className="flex flex-col items-center gap-3">
          <span className={cn("font-display text-2xl font-bold text-muted-foreground", changeSoon && "text-primary")}>
            {changeSoon ? "Prepare a troca" : "Próximo"}
          </span>
          <ChordCard chord={next} size="lg" dimmed={!changeSoon} highlight={changeSoon} className="[&_svg]:max-h-[28vh]" />
        </div>
      </div>

      <div className="mb-5">
        <PatternRow steps={steps} subdivision={subdivision} activeIndex={activeStep} compact meter={meter} pendulum={pendulum} />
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


/** Improviso: a escala sugerida no braço e as notas do acorde atual acesas. */
function ScalePanel({
  scale,
  chord,
  playing,
}: {
  scale: NonNullable<Progression["scale"]>
  chord: Chord
  playing: boolean
}) {
  const info = SCALES[scale.type]
  const chordPcs = QUALITY_FORMULA[chord.quality].map((i) => mod12(chord.root + i))
  const scalePcs = scalePitchClasses(scale.type, scale.root)
  const dots: Dot[] = scaleOnNeck(scale.type, scale.root, 0, 17).map((pos) => {
    const pc = pcAt(pos)
    const kind = pc === scale.root ? "root" : chordPcs.includes(pc) ? "chord" : "scale"
    return { ...pos, kind, label: intervalLabel(pc, scale.root) }
  })
  // notas do acorde que não estão na escala (ex.: o G♯ do E7 em Lá menor) aparecem tracejadas
  const outside = chordPcs.filter((pc) => !scalePcs.includes(pc))
  if (outside.length) {
    for (let string = 0; string < 6; string++)
      for (let fret = 0; fret <= 17; fret++) {
        const pc = pcAt({ string, fret })
        if (outside.includes(pc)) dots.push({ string, fret, kind: "ghost", label: intervalLabel(pc, scale.root) })
      }
  }
  const rootName = prettySymbol(noteName(scale.root))
  return (
    <section aria-labelledby="escala-title" className="flex flex-col gap-4 rounded-3xl border border-border bg-card/60 p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="escala-title" className="font-display text-2xl font-bold">
          Improvise com: {info.name} de {rootName}
        </h2>
        <p className="max-w-[60ch] text-sm text-muted-foreground">{info.use}</p>
      </div>
      <div className="overflow-x-auto">
        <Fretboard
          from={0}
          to={17}
          dots={dots}
          label={`${info.name} de ${rootName} no braço. Notas do acorde ${chord.symbol} destacadas.`}
          className="min-w-[760px]"
        />
      </div>
      <FretboardLegend
        kinds={[
          { kind: "root", text: `Tônica (${rootName})` },
          { kind: "chord", text: `Notas do acorde ${playing ? "que está tocando" : "do início"}: ${prettySymbol(chord.symbol)}` },
          { kind: "scale", text: "Outras notas da escala" },
          ...(outside.length ? [{ kind: "ghost" as const, text: "Nota do acorde fora da escala" }] : []),
        ]}
      />
    </section>
  )
}
