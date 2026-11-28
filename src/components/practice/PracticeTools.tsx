import { useId } from "react"

import { Stepper } from "@/components/Stepper"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { parseKey, transposeKey } from "@/lib/music/harmony"
import { portugueseName } from "@/lib/music/notes"
import { stageName, type Stage } from "@/features/progressions/trilhas"
import { useSettings } from "@/stores/settings"

/** "G" → "Sol maior", "F#m" → "Fá♯ menor", "Bb" → "Si♭ maior" */
export function keyLabel(key: string) {
  const minor = key.endsWith("m")
  return `${portugueseName(minor ? key.slice(0, -1) : key)} ${minor ? "menor" : "maior"}`
}

/** Deslocamentos oferecidos: de 5 semitons abaixo a 6 acima. */
const DELTAS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6]

/**
 * Seletor de tom: lista os 12 tons a partir do original e devolve o
 * deslocamento em semitons.
 */
export function KeySelect({
  original,
  delta,
  onChange,
  tonic = false,
  className,
}: {
  /** tom original (ex.: "G", "Am") */
  original: string
  delta: number
  onChange: (delta: number) => void
  /** mostra só a nota (exercícios de solo, em que a escala define maior/menor) */
  tonic?: boolean
  className?: string
}) {
  const id = useId()
  const minor = parseKey(original).minor
  const options = DELTAS.map((d) => ({
    d,
    key: transposeKey(original, d),
  })).sort(
    (a, b) =>
      ((parseKey(a.key).root - (minor ? 9 : 0) + 12) % 12) -
      ((parseKey(b.key).root - (minor ? 9 : 0) + 12) % 12)
  )
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>{tonic ? "Tônica" : "Tom"}</Label>
      <Select value={String(delta)} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger id={id} className="h-10! w-full min-w-44 text-base">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-96">
          {options.map(({ d, key }) => (
            <SelectItem key={d} value={String(d)}>
              <span className="font-medium">
                {tonic ? portugueseName(key.replace(/m$/, "")) : keyLabel(key)}
              </span>
              {d === 0 && (
                <span className="text-muted-foreground">original</span>
              )}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/** Linha de opção com switch: título, explicação curta e o controle à direita. */
export function SwitchRow({
  label,
  description,
  checked,
  onCheckedChange,
  children,
}: {
  label: string
  description: React.ReactNode
  checked: boolean
  onCheckedChange: (value: boolean) => void
  children?: React.ReactNode
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        <Label
          htmlFor={id}
          className="flex flex-col items-start gap-1 leading-snug"
        >
          <span className="text-sm font-semibold">{label}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {description}
          </span>
        </Label>
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onCheckedChange}
          className="mt-0.5"
        />
      </div>
      {children}
    </div>
  )
}

/** "Subir sozinho" e "o clique some": opções de treino dos players. */
export function TrainingOptions({ goal }: { goal: number }) {
  const auto = useSettings((s) => s.autoSpeed)
  const gapClick = useSettings((s) => s.gapClick)
  const set = useSettings((s) => s.set)
  const setAuto = useSettings((s) => s.setAutoSpeed)

  return (
    <div className="flex flex-col gap-5">
      <SwitchRow
        label="Subir sozinho"
        description={
          auto.enabled
            ? `+${auto.step} BPM a cada ${auto.everyLoops} ${auto.everyLoops === 1 ? "volta" : "voltas"}, até ${goal} BPM.`
            : "O BPM sobe sozinho a cada tantas voltas, até a meta."
        }
        checked={auto.enabled}
        onCheckedChange={(v) => setAuto({ enabled: v })}
      >
        {auto.enabled && (
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <Stepper
              label="Quanto sobe"
              suffix="BPM"
              value={auto.step}
              min={1}
              max={20}
              onChange={(v) => setAuto({ step: v })}
            />
            <Stepper
              label="A cada"
              suffix="voltas"
              value={auto.everyLoops}
              min={1}
              max={8}
              onChange={(v) => setAuto({ everyLoops: v })}
            />
          </div>
        )}
      </SwitchRow>
      <SwitchRow
        label="O clique some"
        description="Dois compassos com clique, dois sem. Continue no tempo e confira se volta junto."
        checked={gapClick}
        onCheckedChange={(v) => set({ gapClick: v })}
      />
    </div>
  )
}

/** Selo do estágio (Iniciante, Básico…). */
export function StageBadge({
  stage,
  className,
}: {
  stage: Stage
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        stage === "iniciante" && "border-in-tune/50 text-in-tune",
        stage === "basico" && "border-primary/40 text-primary/90",
        stage === "intermediario" &&
          "border-primary/70 bg-primary/10 text-primary",
        stage === "avancado" && "border-off-tune/60 text-off-tune",
        stage === "profissional" &&
          "border-off-tune bg-off-tune/15 text-off-tune",
        className
      )}
    >
      {stageName(stage)}
    </span>
  )
}
