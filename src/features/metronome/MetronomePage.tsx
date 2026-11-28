import { useCallback, useEffect } from "react"
import { PlayIcon, SquareIcon } from "lucide-react"

import { PageHeader } from "@/components/layout/AppShell"
import { Stepper } from "@/components/Stepper"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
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
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 md:px-10 md:py-12">
      <PageHeader
        title="Metrônomo"
        description="Mantenha o tempo firme. Comece devagar e só aumente o BPM quando as trocas saírem limpas."
      />

      {/* painel principal */}
      <section
        aria-label="Andamento"
        className="flex flex-col items-center gap-8 rounded-3xl border border-border bg-card px-4 py-8 md:px-10 md:py-10"
      >
        <div className="flex h-10 flex-col items-center justify-center">
          <BeatLights beatsPerBar={beatsPerBar} accents={accents} accentEnabled={s.accent} tick={myTick} />
          <span className={cn("mt-2 h-4 text-xs font-medium text-muted-foreground", !myTick?.isCountIn && "invisible")}>
            Contagem
          </span>
        </div>

        <BpmControl bpm={s.bpm} onChange={setBpm} onTap={tap} tapCount={count} />

        <Button
          size="lg"
          onClick={toggle}
          className={cn("h-14 min-w-48 rounded-full text-lg", active && "bg-secondary text-foreground hover:bg-secondary/80")}
        >
          {active ? <SquareIcon data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}
          {active ? "Parar" : "Tocar"}
        </Button>
      </section>

      {/* ajustes */}
      <section aria-label="Ajustes" className="grid gap-x-10 gap-y-6 rounded-3xl border border-border bg-card/60 p-6 md:grid-cols-2 md:p-8">
        <div className="flex flex-col gap-2">
          <Label id="ts-label">Compasso</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="ts-label"
            value={s.timeSignature}
            onValueChange={(v) => v && s.set({ timeSignature: v as TimeSignature })}
          >
            {(["2/4", "3/4", "4/4", "6/8"] as const).map((ts) => (
              <ToggleGroupItem key={ts} value={ts} className="h-10 min-w-14 font-display text-lg font-bold">
                {ts}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2">
          <Label id="sub-label">Subdivisão</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="sub-label"
            value={String(s.subdivision)}
            onValueChange={(v) => v && s.set({ subdivision: Number(v) as Subdivision })}
            className="flex-wrap"
          >
            {SUBDIVISIONS.map((sd) => (
              <ToggleGroupItem key={sd.value} value={String(sd.value)} className="h-10" title={sd.hint}>
                {sd.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2">
          <Label id="sound-label">Som do clique</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="sound-label"
            value={s.sound}
            onValueChange={(v) => v && s.set({ sound: v as ClickSound })}
          >
            <ToggleGroupItem value="madeira" className="h-10 px-4">Madeira</ToggleGroupItem>
            <ToggleGroupItem value="bip" className="h-10 px-4">Bip</ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2">
          <Label id="count-label">Contagem antes de começar</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="count-label"
            value={String(s.countInBars)}
            onValueChange={(v) => v && s.set({ countInBars: Number(v) as 0 | 1 | 2 })}
          >
            <ToggleGroupItem value="0" className="h-10 px-4">Sem contagem</ToggleGroupItem>
            <ToggleGroupItem value="1" className="h-10 px-4">1 compasso</ToggleGroupItem>
            <ToggleGroupItem value="2" className="h-10 px-4">2 compassos</ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-border px-4 py-3">
          <Label htmlFor="accent" className="flex flex-col items-start gap-0.5">
            <span>Acentuar o 1º tempo</span>
            <span className="text-xs font-normal text-muted-foreground">Clique mais forte no início de cada compasso</span>
          </Label>
          <Switch id="accent" checked={s.accent} onCheckedChange={(v) => s.set({ accent: v })} />
        </div>

        <div className="flex flex-col gap-3">
          <Label id="vol-label">Volume</Label>
          <Slider
            aria-labelledby="vol-label"
            min={0}
            max={1}
            step={0.01}
            value={[s.volume]}
            onValueChange={([v]) => s.set({ volume: v })}
            className="mt-2"
          />
        </div>
      </section>

      {/* treino de velocidade */}
      <section aria-labelledby="trainer-title" className="flex flex-col gap-5 rounded-3xl border border-border bg-card/60 p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="trainer-title" className="font-display text-3xl font-bold">
              Treino de velocidade
            </h2>
            <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">
              O metrônomo acelera sozinho em pequenos passos, até o BPM alvo. Ótimo para ganhar velocidade nas trocas de acorde sem perceber.
            </p>
          </div>
          <Switch
            aria-label="Ativar treino de velocidade"
            checked={trainer.enabled}
            onCheckedChange={(v) => s.setTrainer({ enabled: v })}
          />
        </div>
        <div className={cn("flex flex-wrap gap-x-10 gap-y-5", !trainer.enabled && "opacity-50")}>
          <Stepper label="Aumentar" suffix="BPM" value={trainer.step} min={1} max={20} onChange={(v) => s.setTrainer({ step: v })} />
          <Stepper label="A cada" suffix="compassos" value={trainer.everyBars} min={1} max={32} onChange={(v) => s.setTrainer({ everyBars: v })} />
          <Stepper label="Até" suffix="BPM" value={trainer.target} min={BPM_MIN} max={BPM_MAX} step={5} onChange={(v) => s.setTrainer({ target: v })} />
        </div>
        {trainer.enabled && (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {s.bpm >= trainer.target
              ? `Alvo de ${trainer.target} BPM alcançado.`
              : nextRaiseIn !== null
                ? `Próximo aumento em ${nextRaiseIn} ${nextRaiseIn === 1 ? "compasso" : "compassos"}.`
                : `Ao tocar, sobe ${trainer.step} BPM a cada ${trainer.everyBars} compassos até ${trainer.target} BPM.`}
          </p>
        )}
      </section>

      <Shortcuts />
    </div>
  )
}

export function Shortcuts() {
  return (
    <section aria-label="Atalhos de teclado" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <Kbd>Espaço</Kbd> tocar ou parar
      </span>
      <span className="flex items-center gap-1.5">
        <Kbd>←</Kbd>
        <Kbd>→</Kbd> 1 BPM
      </span>
      <span className="flex items-center gap-1.5">
        <Kbd>↓</Kbd>
        <Kbd>↑</Kbd> 5 BPM
      </span>
      <span className="flex items-center gap-1.5">
        <Kbd>T</Kbd> tap tempo
      </span>
    </section>
  )
}
