import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router"
import {
  CableIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleHelpIcon,
  ListMusicIcon,
  MicIcon,
  MicOffIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Field, Page, PageHeader, Panel } from "@/components/layout/Page"
import { ConsoleGroup, Notice } from "@/components/practice/PlayerLayout"
import { Stepper } from "@/components/Stepper"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Segmented } from "@/components/ui/segmented"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import { playNote } from "@/lib/audio/pluck"
import { playTunedSound } from "@/lib/audio/ui-sounds"
import {
  nearestNote,
  noteToFrequency,
  parseNote,
  portugueseName,
  prettyName,
} from "@/lib/music/notes"
import {
  A4_MAX,
  A4_MIN,
  useSettings,
  type InputChannel,
  type Sensitivity,
  type TunerMode,
} from "@/stores/settings"

import { centsToTarget, guessGuitarInput, matchString } from "./pitch"
import { StringSelector } from "./StringSelector"
import { CentsTrail, TunerGauge } from "./TunerGauge"
import { inputName, useAudioInputs } from "./useAudioInputs"
import { getTuning, TUNINGS } from "./tunings"
import { usePitchDetector } from "./usePitchDetector"

const IN_TUNE = 5
const HOLD_TO_CONFIRM_MS = 700
const NO_STRINGS: ReadonlySet<number> = new Set()

const MODE_HINTS: Record<TunerMode, { label: string; hint: string }> = {
  auto: {
    label: "Automático",
    hint: "Descobre sozinho qual corda você tocou.",
  },
  manual: {
    label: "Manual",
    hint: "Você escolhe a corda clicando nela, lá embaixo.",
  },
  cromatico: {
    label: "Cromático",
    hint: "Mostra qualquer nota, sem depender da afinação.",
  },
}

const hz = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
const hz2 = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatCents(cents: number) {
  const r = Math.round(cents)
  if (r === 0) return "0"
  return r > 0 ? `+${r}` : `−${Math.abs(r)}`
}

type Reading = {
  name: string
  octave: number
  cents: number | null
  target: number
  stringIndex: number | null
}

export function TunerPage() {
  const {
    tuningId,
    tunerMode,
    manualString,
    a4,
    sensitivity,
    practiceTuning,
    inputDeviceId,
    inputDeviceLabel,
    inputChannel,
    inputGainDb,
    set,
  } = useSettings()

  // /afinador?afinacao=drop-d (vindo de um exercício): já abre na afinação certa
  const [params, setParams] = useSearchParams()
  const requestedTuning = params.get("afinacao")
  useEffect(() => {
    if (!requestedTuning) return
    if (TUNINGS.some((t) => t.id === requestedTuning))
      set({ tuningId: requestedTuning, manualString: 0 })
    setParams({}, { replace: true })
  }, [requestedTuning, set, setParams])
  const tuning = getTuning(tuningId)
  const detector = usePitchDetector({
    sensitivity,
    deviceId: inputDeviceId,
    channel: inputChannel,
    gainDb: inputGainDb,
  })
  const listening = detector.status === "listening"
  const inputs = useAudioInputs(detector.status)

  // o navegador às vezes troca o id da entrada: reencontra pelo nome
  useEffect(() => {
    if (
      !inputDeviceId ||
      inputs.length === 0 ||
      inputs.some((d) => d.deviceId === inputDeviceId)
    )
      return
    const sameName = inputs.find((d) => d.label === inputDeviceLabel)
    if (sameName) set({ inputDeviceId: sameName.deviceId })
  }, [inputs, inputDeviceId, inputDeviceLabel, set])

  const chooseInput = (deviceId: string) => {
    const device = inputs.find((d) => d.deviceId === deviceId)
    set({ inputDeviceId: deviceId, inputDeviceLabel: device?.label ?? "" })
  }
  // interface USB conectada, mas o afinador está ouvindo outra entrada
  const suggestion = guessGuitarInput(inputs)
  const showSuggestion =
    suggestion &&
    suggestion.deviceId !== inputDeviceId &&
    !/usb|cube|interface/i.test(detector.deviceLabel)

  const targets = useMemo(
    () => tuning.strings.map((n) => noteToFrequency(n, a4)),
    [tuning, a4]
  )

  /** desvio em cents para uma frequência, conforme o modo (usado pelo ponteiro a cada quadro) */
  const centsFor = useCallback(
    (f: number) => {
      if (tunerMode === "cromatico") return nearestNote(f, a4).cents
      if (tunerMode === "manual")
        return centsToTarget(
          f,
          targets[Math.min(manualString, targets.length - 1)]
        ).cents
      return matchString(f, targets).cents
    },
    [tunerMode, manualString, targets, a4]
  )
  const { frequencyRef } = detector
  const readCents = useCallback(() => {
    const f = frequencyRef.current
    return f === null ? null : centsFor(f)
  }, [frequencyRef, centsFor])

  const reading: Reading | null = useMemo(() => {
    const f = detector.frequency
    if (tunerMode === "cromatico") {
      if (f === null) return null
      const n = nearestNote(f, a4)
      return {
        name: n.name,
        octave: n.octave,
        cents: n.cents,
        target: n.frequency,
        stringIndex: null,
      }
    }
    if (tunerMode === "manual") {
      const idx = Math.min(manualString, tuning.strings.length - 1)
      const { name, octave } = parseNote(tuning.strings[idx])
      const cents = f === null ? null : centsToTarget(f, targets[idx]).cents
      return { name, octave, cents, target: targets[idx], stringIndex: idx }
    }
    if (f === null) return null
    const m = matchString(f, targets)
    const { name, octave } = parseNote(tuning.strings[m.index])
    return {
      name,
      octave,
      cents: m.cents,
      target: targets[m.index],
      stringIndex: m.index,
    }
  }, [detector.frequency, tunerMode, manualString, tuning, targets, a4])

  const cents = reading?.cents ?? null
  const inTune = cents !== null && Math.abs(cents) <= IN_TUNE

  // marca a corda como afinada depois de ficar ~0,7 s dentro da faixa.
  // A lista vale para uma afinação + calibração; trocou, ela recomeça vazia.
  const tunedKey = `${tuningId}@${a4}`
  const [tunedState, setTunedState] = useState<{
    key: string
    strings: ReadonlySet<number>
  }>(() => ({
    key: tunedKey,
    strings: new Set(),
  }))
  const tuned = tunedState.key === tunedKey ? tunedState.strings : NO_STRINGS
  const inTuneSince = useRef<{
    key: string
    index: number
    since: number
  } | null>(null)
  useEffect(() => {
    const idx = reading?.stringIndex
    if (!detector.live || idx === null || idx === undefined || !inTune) {
      inTuneSince.current = null
      return
    }
    const now = performance.now()
    const since = inTuneSince.current
    if (since?.index !== idx || since.key !== tunedKey) {
      inTuneSince.current = { key: tunedKey, index: idx, since: now }
    } else if (now - since.since > HOLD_TO_CONFIRM_MS && !tuned.has(idx)) {
      setTunedState({ key: tunedKey, strings: new Set(tuned).add(idx) })
      if (useSettings.getState().uiSounds) void playTunedSound()
    }
  }, [detector.live, reading, inTune, tuned, tunedKey])

  const status = (() => {
    if (!listening) return { text: "Entrada desligada", tone: "idle" as const }
    if (cents === null)
      return {
        text:
          tunerMode === "manual"
            ? "Toque a corda escolhida"
            : "Toque uma corda",
        tone: "idle" as const,
      }
    if (inTune) return { text: "Afinado", tone: "ok" as const }
    if (cents < -50)
      return { text: "Muito grave: aperte bem a corda", tone: "off" as const }
    if (cents > 50)
      return { text: "Muito agudo: afrouxe bem a corda", tone: "off" as const }
    return cents < 0
      ? { text: "Grave: aperte a corda", tone: "off" as const }
      : { text: "Agudo: afrouxe a corda", tone: "off" as const }
  })()

  const selectString = (index: number) => {
    void playNote(targets[index])
    if (tunerMode !== "manual") return
    set({ manualString: index })
  }

  const showNote =
    reading && (detector.frequency !== null || tunerMode === "manual")

  const power = listening ? (
    <Button size="lg" variant="secondary" onClick={detector.stop}>
      <MicOffIcon data-icon="inline-start" />
      Desligar entrada
    </Button>
  ) : (
    <Button
      size="lg"
      disabled={detector.status === "starting"}
      onClick={() => void detector.start()}
    >
      <MicIcon data-icon="inline-start" />
      {detector.status === "starting"
        ? "Aguardando permissão…"
        : "Ligar entrada"}
    </Button>
  )

  return (
    <Page>
      <PageHeader
        title="Afinador"
        description="Ligue a entrada (microfone ou pedaleira USB) e toque uma corda por vez. Clique numa corda para ouvir a nota certa."
      />

      {detector.error && (
        <Notice
          icon={TriangleAlertIcon}
          tone="warn"
          title="Entrada de áudio indisponível"
        >
          {detector.error}
        </Notice>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_27rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* painel do medidor */}
          <Panel
            tone="raised"
            aria-label="Medidor de afinação"
            className="flex flex-col gap-6"
          >
            <div
              className={cn(
                "overflow-hidden rounded-xl bg-paper px-2 pt-3 text-ink shadow-[inset_0_2px_12px_rgb(0_0_0/0.25)] transition-shadow duration-300 md:px-8",
                inTune &&
                  detector.live &&
                  "shadow-[inset_0_2px_12px_rgb(0_0_0/0.25),0_0_0_3px_var(--in-tune)]"
              )}
            >
              <TunerGauge
                readCents={readCents}
                active={listening && detector.frequency !== null}
                inTune={inTune && detector.live}
              />
              <div className="px-2 pb-2 md:px-6">
                <CentsTrail readCents={readCents} />
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
              <div className="flex items-end gap-5" aria-live="polite">
                <div
                  key={showNote ? `${reading.name}${reading.octave}` : "vazio"}
                  className={cn(
                    "font-display text-8xl leading-[0.8] font-extrabold tracking-tight transition-opacity motion-safe:animate-[note-settle_220ms_cubic-bezier(0.23,1,0.32,1)] md:text-9xl",
                    !showNote && "text-muted-foreground/20",
                    showNote &&
                      !detector.live &&
                      tunerMode !== "manual" &&
                      "opacity-60"
                  )}
                >
                  {showNote ? prettyName(reading.name) : "–"}
                  {showNote && (
                    <sub className="ml-1 align-baseline text-3xl font-bold text-muted-foreground">
                      {reading.octave}
                    </sub>
                  )}
                </div>
                <div className="flex flex-col gap-1 pb-1">
                  <span className="text-xl font-semibold">
                    {showNote ? portugueseName(reading.name) : " "}
                  </span>
                  <dl className="grid grid-cols-[auto_auto] gap-x-3 text-sm text-muted-foreground">
                    <dt>Ouvido</dt>
                    <dd className="font-semibold text-foreground tabular-nums">
                      {detector.frequency !== null
                        ? `${hz.format(detector.frequency)} Hz`
                        : "—"}
                    </dd>
                    <dt>Alvo</dt>
                    <dd className="font-semibold text-foreground tabular-nums">
                      {reading ? `${hz2.format(reading.target)} Hz` : "—"}
                    </dd>
                    <dt>Desvio</dt>
                    <dd className="font-semibold text-foreground tabular-nums">
                      {cents !== null ? `${formatCents(cents)} cents` : "—"}
                    </dd>
                  </dl>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 md:justify-end">
                <span
                  aria-hidden
                  className={cn(
                    "size-5 rounded-full border-2 border-black/40 transition-[background-color,box-shadow] duration-150",
                    status.tone === "ok" &&
                      "bg-in-tune shadow-[0_0_18px_4px_color-mix(in_oklab,var(--in-tune)_70%,transparent)]",
                    status.tone === "off" && "bg-off-tune/80",
                    status.tone === "idle" && "bg-surface-1"
                  )}
                />
                <span
                  role="status"
                  className={cn(
                    "font-display text-3xl font-bold",
                    status.tone === "ok" && "text-in-tune",
                    status.tone === "off" && "text-off-tune",
                    status.tone === "idle" && "text-muted-foreground"
                  )}
                >
                  {status.text}
                </span>
                {!listening && <span className="ml-2">{power}</span>}
              </div>
            </div>

            <section
              aria-labelledby="strings-title"
              className="flex flex-col gap-3 border-t border-border/70 pt-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2
                  id="strings-title"
                  className="font-display text-2xl font-bold"
                >
                  Cordas
                </h2>
                <p
                  className={cn(
                    "text-sm",
                    tuned.size === tuning.strings.length
                      ? "font-semibold text-in-tune"
                      : "text-muted-foreground"
                  )}
                >
                  {tuned.size === tuning.strings.length
                    ? `Todas afinadas em ${tuning.name}. Bom estudo!`
                    : `${tuned.size} de ${tuning.strings.length} afinadas em ${tuning.name}`}
                </p>
              </div>
              <StringSelector
                strings={tuning.strings}
                activeIndex={reading?.stringIndex ?? null}
                tuned={tuned}
                onSelect={selectString}
              />
            </section>
          </Panel>
        </div>

        <aside
          aria-label="Ajustes do afinador"
          className="flex flex-col gap-4 xl:sticky xl:top-6"
        >
          <ConsoleGroup title="Afinação">
            <Field label="Afinação da guitarra" htmlFor="tuning">
              {() => (
                <>
                  <Select
                    value={tuningId}
                    onValueChange={(v) => set({ tuningId: v, manualString: 0 })}
                  >
                    <SelectTrigger
                      id="tuning"
                      className="h-10! w-full text-base"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper" className="max-h-96">
                      <SelectGroup>
                        <SelectLabel>Populares</SelectLabel>
                        {TUNINGS.filter((t) => t.group === "popular").map(
                          (t) => (
                            <TuningItem key={t.id} id={t.id} />
                          )
                        )}
                      </SelectGroup>
                      <SelectSeparator />
                      <SelectGroup>
                        <SelectLabel>Outras</SelectLabel>
                        {TUNINGS.filter((t) => t.group === "outras").map(
                          (t) => (
                            <TuningItem key={t.id} id={t.id} />
                          )
                        )}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {tuning.practice &&
                    (practiceTuning === tuning.id ? (
                      <span className="flex items-center gap-1.5 text-xs text-in-tune">
                        <CheckIcon className="size-3.5" aria-hidden />
                        As progressões estão nesta afinação
                      </span>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="-ml-3 w-fit text-primary"
                        onClick={() => {
                          set({ practiceTuning: tuning.id })
                          toast(`As progressões agora usam ${tuning.name}`)
                        }}
                      >
                        <ListMusicIcon data-icon="inline-start" />
                        Usar esta afinação nas progressões
                      </Button>
                    ))}
                </>
              )}
            </Field>

            <Field label="Modo" hint={MODE_HINTS[tunerMode].hint}>
              {(id) => (
                <Segmented
                  aria-labelledby={id}
                  value={tunerMode}
                  onValueChange={(v) => set({ tunerMode: v as TunerMode })}
                  options={(Object.keys(MODE_HINTS) as TunerMode[]).map(
                    (m) => ({ value: m, label: MODE_HINTS[m].label })
                  )}
                />
              )}
            </Field>

            <div className="flex flex-wrap gap-x-8 gap-y-5">
              <Stepper
                label="Calibração (Lá 4)"
                suffix="Hz"
                value={a4}
                min={A4_MIN}
                max={A4_MAX}
                onChange={(v) => set({ a4: v })}
              />
              <Field label="Sensibilidade">
                {(id) => (
                  <Segmented
                    aria-labelledby={id}
                    value={sensitivity}
                    onValueChange={(v) =>
                      set({ sensitivity: v as Sensitivity })
                    }
                    options={[
                      { value: "baixa", label: "Baixa" },
                      { value: "media", label: "Média" },
                      { value: "alta", label: "Alta" },
                    ]}
                  />
                )}
              </Field>
            </div>
          </ConsoleGroup>

          {/* entrada de áudio */}
          <Collapsible
            defaultOpen={!listening}
            className="rounded-2xl border border-border/60 bg-rail/70"
          >
            <div className="flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2
                    id="input-title"
                    className="font-display text-xl leading-none font-bold"
                  >
                    Entrada de áudio
                  </h2>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {listening
                      ? `Ouvindo: ${inputName(detector.deviceLabel) || "entrada padrão"}${
                          detector.channel === null
                            ? ""
                            : `, canal ${detector.channel === 0 ? "esquerdo" : "direito"}`
                        }`
                      : "Microfone do notebook ou a guitarra numa interface/pedaleira USB."}
                  </p>
                </div>
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Mostrar ou esconder os ajustes de entrada"
                    className="group/ct shrink-0"
                  >
                    <ChevronDownIcon className="transition-transform duration-200 group-data-[state=open]/ct:rotate-180" />
                  </Button>
                </CollapsibleTrigger>
              </div>
              {listening && power}
              <LevelMeter level={listening ? detector.level : 0} />
            </div>

            <CollapsibleContent className="flex flex-col gap-5 border-t border-border/60 p-5">
              {showSuggestion && (
                <Notice
                  icon={CableIcon}
                  title={`Encontrei ${inputName(suggestion.label)}`}
                  action={
                    <Button
                      size="sm"
                      onClick={() => chooseInput(suggestion.deviceId)}
                      className="mt-1"
                    >
                      Usar {inputName(suggestion.label)}
                    </Button>
                  }
                >
                  Parece ser a interface ou pedaleira da guitarra. Quer que o
                  afinador ouça por ela?
                </Notice>
              )}

              <Field
                label="Dispositivo"
                htmlFor="input-device"
                hint={
                  inputs.length === 0
                    ? "Ligue a entrada uma vez para o navegador mostrar os nomes."
                    : undefined
                }
              >
                {() => (
                  <Select
                    value={inputDeviceId || "padrao"}
                    onValueChange={(v) => chooseInput(v === "padrao" ? "" : v)}
                  >
                    <SelectTrigger
                      id="input-device"
                      className="h-10! w-full text-base"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="padrao">Padrão do sistema</SelectItem>
                      {inputs
                        .filter(
                          (d) =>
                            d.deviceId !== "default" &&
                            d.deviceId !== "communications"
                        )
                        .map((d) => (
                          <SelectItem key={d.deviceId} value={d.deviceId}>
                            {inputName(d.label)}
                          </SelectItem>
                        ))}
                      {inputDeviceId &&
                        !inputs.some((d) => d.deviceId === inputDeviceId) && (
                          <SelectItem value={inputDeviceId}>
                            {inputDeviceLabel || "Entrada salva"} (desconectada)
                          </SelectItem>
                        )}
                    </SelectContent>
                  </Select>
                )}
              </Field>

              <Field
                label="Canal"
                hint="Muitas interfaces mandam a guitarra por um canal só. No automático, o app usa o que tiver som."
              >
                {(id) => (
                  <Segmented
                    aria-labelledby={id}
                    value={inputChannel}
                    onValueChange={(v) =>
                      set({ inputChannel: v as InputChannel })
                    }
                    options={[
                      { value: "auto", label: "Automático" },
                      { value: "esquerdo", label: "Esquerdo" },
                      { value: "direito", label: "Direito" },
                    ]}
                  />
                )}
              </Field>

              <Field
                label={
                  <>
                    Ganho{" "}
                    <span className="font-normal text-muted-foreground tabular-nums">
                      +{inputGainDb} dB
                    </span>
                  </>
                }
                htmlFor="input-gain"
              >
                {() => (
                  <Slider
                    id="input-gain"
                    min={0}
                    max={24}
                    step={1}
                    value={[inputGainDb]}
                    onValueChange={([v]) => set({ inputGainDb: v })}
                    aria-label="Ganho da entrada"
                    className="h-9"
                  />
                )}
              </Field>

              {listening && detector.clipping && (
                <p
                  role="status"
                  className="flex items-start gap-2 text-sm font-semibold text-off-tune"
                >
                  <TriangleAlertIcon
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden
                  />
                  O sinal está estourando na interface. Abaixe o volume da
                  guitarra ou o volume de saída da pedaleira.
                </p>
              )}
              {listening && detector.lowSignal && !detector.clipping && (
                <p
                  role="status"
                  className="flex items-start gap-2 text-sm font-semibold text-primary"
                >
                  <TriangleAlertIcon
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden
                  />
                  Quase nenhum som chegando. Toque uma corda; se o medidor não
                  mexer, aumente o ganho, troque o canal ou confira a entrada
                  escolhida.
                </p>
              )}
              {listening && detector.fellBack && (
                <p role="status" className="text-sm text-muted-foreground">
                  A entrada escolhida não está conectada; o afinador está usando
                  a padrão do sistema.
                </p>
              )}

              <InputHelp />
            </CollapsibleContent>
          </Collapsible>
        </aside>
      </div>
    </Page>
  )
}

function TuningItem({ id }: { id: string }) {
  const t = getTuning(id)
  return (
    <SelectItem value={t.id}>
      <span className="font-medium">{t.name}</span>
      <span className="text-muted-foreground">
        {t.strings.map((s) => prettyName(parseNote(s).name)).join(" ")}
      </span>
    </SelectItem>
  )
}

/** Medidor de entrada em LEDs, para ver se o som está chegando. */
function LevelMeter({ level }: { level: number }) {
  const segments = 18
  const lit = Math.round(level * segments)
  return (
    <div
      className="flex items-center gap-2"
      aria-label="Nível da entrada"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(level * 100)}
    >
      <span className="text-xs text-muted-foreground">Nível</span>
      <div className="flex flex-1 gap-0.5">
        {Array.from({ length: segments }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-3 flex-1 rounded-[2px] bg-muted transition-colors duration-75",
              i < lit &&
                (i >= segments - 2
                  ? "bg-off-tune"
                  : i >= segments - 5
                    ? "bg-primary"
                    : "bg-in-tune")
            )}
          />
        ))}
      </div>
    </div>
  )
}

/** Passo a passo para quando a interface/pedaleira USB não é reconhecida. */
function InputHelp() {
  return (
    <details className="group rounded-xl border border-border/70 bg-background/40 px-4 py-3 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold marker:hidden">
        <CircleHelpIcon className="size-4 text-primary" aria-hidden />A guitarra
        não aparece ou o ponteiro não mexe?
      </summary>
      <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-muted-foreground">
        <li>
          <span className="text-foreground">Cabo de dados.</span> Alguns cabos
          micro-USB só carregam e não passam áudio. Se a pedaleira acende mas
          não aparece na lista, troque o cabo (o que veio com ela ou um de
          celular que transfere arquivos).
        </li>
        <li>
          <span className="text-foreground">Escolha a entrada certa.</span>{" "}
          Ligue a entrada uma vez, abra &ldquo;Dispositivo&rdquo; e escolha a
          pedaleira (no Linux ela costuma aparecer como &ldquo;USB Audio&rdquo;
          ou com o nome da marca). O app lembra a escolha.
        </li>
        <li>
          <span className="text-foreground">Perfil de entrada no Linux.</span>{" "}
          Se ela não aparece na lista, abra Configurações → Som (ou o programa{" "}
          <code>pavucontrol</code>, aba Configuração) e mude o perfil do
          dispositivo USB para um que tenha entrada: &ldquo;Duplex estéreo
          analógico&rdquo; / &ldquo;Analog Stereo Duplex&rdquo; ou &ldquo;Pro
          Audio&rdquo;. Depois desligue e ligue a entrada aqui.
        </li>
        <li>
          <span className="text-foreground">Canal e ganho.</span> Se o medidor
          mexe pouco, tente o canal Esquerdo ou Direito e suba o ganho. Se
          aparecer o aviso de sinal estourando, abaixe o volume da guitarra ou
          da pedaleira.
        </li>
        <li>
          <span className="text-foreground">Som limpo para afinar.</span>{" "}
          Distorção, chorus e delay confundem qualquer afinador. Use um patch
          limpo (ou desligue os efeitos) e, se ainda falhar, coloque a
          Sensibilidade em Alta.
        </li>
        <li>
          <span className="text-foreground">Outros programas.</span> Se outro
          programa de áudio estiver usando a interface com exclusividade,
          feche-o. Desconectar e reconectar o USB com o app aberto também
          funciona: a lista se atualiza sozinha.
        </li>
      </ol>
    </details>
  )
}
