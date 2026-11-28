import { useCallback, useEffect } from "react"

import { Field, Page, PageHeader, Panel } from "@/components/layout/Page"
import { SwitchRow } from "@/components/practice/PracticeTools"
import { PlayButton, ShortcutsHint } from "@/components/practice/Transport"
import { Stepper } from "@/components/Stepper"
import { Segmented } from "@/components/ui/segmented"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import { useTransportHotkeys } from "@/hooks/use-transport-hotkeys"
import {
  BPM_MAX,
  BPM_MIN,
  clampBpm,
  useSettings,
  type ClickSound,
  type Subdivision,
  type TimeSignature,
} from "@/stores/settings"

import { BeatLights } from "./BeatLights"
import { BpmControl, useTapTempo } from "./BpmControl"
import { timeSignatureInfo } from "./engine"
import { stopTransport, toggleTransport, useTransport } from "./transport"

const SUBDIVISIONS: { value: Subdivision; label: string; hint: string }[] = [
  { value: 1, label: "Semínima", hint: "1 clique por tempo" },
  { value: 2, label: "Colcheia", hint: "2 cliques por tempo" },
  { value: 3, label: "Tercina", hint: "3 cliques por tempo" },
  { value: 4, label: "Semicolcheia", hint: "4 cliques por tempo" },
]

export function MetronomePage() {
  const s = useSettings()
  const { playing, owner, tick } = useTransport()
  const active = playing && owner === "metronome"
  const myTick = active ? tick : null
  const { beatsPerBar, accents } = timeSignatureInfo(s.timeSignature)

  const setBpm = s.setBpm
  const { tap, count } = useTapTempo(setBpm)
  const toggle = useCallback(() => toggleTransport("metronome"), [])

  useTransportHotkeys({
    onToggle: toggle,
    onBpmDelta: (d) => setBpm(clampBpm(useSettings.getState().bpm + d)),
    onTap: tap,
  })

  // ao sair da página, o metrônomo para
  useEffect(() => () => stopTransport("metronome"), [])

  const barsPlayed = myTick && !myTick.isCountIn ? myTick.bar : 0
  const trainer = s.trainer
  const nextRaiseIn =
    trainer.enabled && active && s.bpm < trainer.target
      ? trainer.everyBars - (barsPlayed % trainer.everyBars)
      : null

  return (
    <Page>
      <PageHeader
        title="Metrônomo"
        description="Mantenha o tempo firme. Comece devagar e só aumente o BPM quando as trocas saírem limpas."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* painel principal */}
        <Panel
          tone="raised"
          aria-label="Andamento"
          className="flex flex-col items-center gap-8 px-4 py-8 md:px-10 md:py-12 xl:sticky xl:top-6"
        >
          <div className="flex h-12 flex-col items-center justify-center">
            <BeatLights
              beatsPerBar={beatsPerBar}
              accents={accents}
              accentEnabled={s.accent}
              tick={myTick}
            />
            <span
              className={cn(
                "mt-2 h-4 text-xs font-medium text-muted-foreground",
                !myTick?.isCountIn && "invisible"
              )}
            >
              Contagem
            </span>
          </div>

          <BpmControl
            bpm={s.bpm}
            onChange={setBpm}
            onTap={tap}
            tapCount={count}
          />

          <PlayButton
            active={active}
            onToggle={toggle}
            owner="metronome"
            size="xl"
          />
        </Panel>

        <div className="flex flex-col gap-6">
          {/* ajustes */}
          <Panel
            tone="sunken"
            aria-label="Ajustes"
            className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-1"
          >
            <Field label="Compasso">
              {(id) => (
                <Segmented
                  aria-labelledby={id}
                  value={s.timeSignature}
                  onValueChange={(v) =>
                    s.set({ timeSignature: v as TimeSignature })
                  }
                  itemClassName="min-w-14 font-display text-lg font-bold"
                  options={(["2/4", "3/4", "4/4", "6/8"] as const).map(
                    (ts) => ({ value: ts, label: ts })
                  )}
                />
              )}
            </Field>

            <Field
              label="Subdivisão"
              hint={SUBDIVISIONS.find((sd) => sd.value === s.subdivision)?.hint}
            >
              {(id) => (
                <Segmented
                  aria-labelledby={id}
                  value={String(s.subdivision)}
                  onValueChange={(v) =>
                    s.set({ subdivision: Number(v) as Subdivision })
                  }
                  options={SUBDIVISIONS.map((sd) => ({
                    value: String(sd.value),
                    label: sd.label,
                    title: sd.hint,
                  }))}
                />
              )}
            </Field>

            <Field label="Som do clique">
              {(id) => (
                <Segmented
                  aria-labelledby={id}
                  value={s.sound}
                  onValueChange={(v) => s.set({ sound: v as ClickSound })}
                  options={[
                    { value: "madeira", label: "Madeira" },
                    { value: "bip", label: "Bip" },
                  ]}
                />
              )}
            </Field>

            <Field label="Contagem antes de começar">
              {(id) => (
                <Segmented
                  aria-labelledby={id}
                  value={String(s.countInBars)}
                  onValueChange={(v) =>
                    s.set({ countInBars: Number(v) as 0 | 1 | 2 })
                  }
                  options={[
                    { value: "0", label: "Sem contagem" },
                    { value: "1", label: "1 compasso" },
                    { value: "2", label: "2 compassos" },
                  ]}
                />
              )}
            </Field>

            <SwitchRow
              label="Acentuar o 1º tempo"
              description="Clique mais forte no início de cada compasso."
              checked={s.accent}
              onCheckedChange={(v) => s.set({ accent: v })}
            />

            <Field
              label={
                <>
                  Volume{" "}
                  <span className="font-normal text-muted-foreground tabular-nums">
                    {Math.round(s.volume * 100)}%
                  </span>
                </>
              }
            >
              {(id) => (
                <Slider
                  aria-labelledby={id}
                  min={0}
                  max={1}
                  step={0.01}
                  value={[s.volume]}
                  onValueChange={([v]) => s.set({ volume: v })}
                  className="h-9"
                />
              )}
            </Field>
          </Panel>

          {/* treino de velocidade */}
          <Panel
            aria-labelledby="trainer-title"
            className="flex flex-col gap-5"
          >
            <SwitchRow
              label="Treino de velocidade"
              description="O metrônomo acelera sozinho em pequenos passos, até o BPM alvo. Ganha velocidade nas trocas sem perceber."
              checked={trainer.enabled}
              onCheckedChange={(v) => s.setTrainer({ enabled: v })}
            >
              <div
                className={cn(
                  "flex flex-wrap gap-x-8 gap-y-4 transition-opacity duration-150",
                  !trainer.enabled && "pointer-events-none opacity-45"
                )}
                aria-disabled={!trainer.enabled}
              >
                <Stepper
                  label="Aumentar"
                  suffix="BPM"
                  value={trainer.step}
                  min={1}
                  max={20}
                  onChange={(v) => s.setTrainer({ step: v })}
                />
                <Stepper
                  label="A cada"
                  suffix="compassos"
                  value={trainer.everyBars}
                  min={1}
                  max={32}
                  onChange={(v) => s.setTrainer({ everyBars: v })}
                />
                <Stepper
                  label="Até"
                  suffix="BPM"
                  value={trainer.target}
                  min={BPM_MIN}
                  max={BPM_MAX}
                  step={5}
                  onChange={(v) => s.setTrainer({ target: v })}
                />
              </div>
            </SwitchRow>
            <h2 id="trainer-title" className="sr-only">
              Treino de velocidade
            </h2>
            {trainer.enabled && (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {s.bpm >= trainer.target
                  ? `Alvo de ${trainer.target} BPM alcançado.`
                  : nextRaiseIn !== null
                    ? `Próximo aumento em ${nextRaiseIn} ${nextRaiseIn === 1 ? "compasso" : "compassos"}.`
                    : `Ao tocar, sobe ${trainer.step} BPM a cada ${trainer.everyBars} compassos até ${trainer.target} BPM.`}
              </p>
            )}
          </Panel>
        </div>
      </div>

      <ShortcutsHint />
    </Page>
  )
}
