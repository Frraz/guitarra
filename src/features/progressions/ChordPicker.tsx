import { useState } from "react"
import { CheckIcon } from "lucide-react"

import { ChordCard } from "@/components/chord/ChordCard"
import { NotePicker } from "@/components/chord/NotePicker"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { findChord, listChords } from "@/features/chords/catalog"
import type { ChordQuality, ChordTuning } from "@/features/chords/chords"

const QUALITIES: { value: ChordQuality; label: string }[] = [
  { value: "power", label: "Power chord" },
  { value: "maior", label: "Maior" },
  { value: "menor", label: "Menor" },
  { value: "7", label: "7" },
  { value: "m7", label: "m7" },
  { value: "maj7", label: "maj7" },
  { value: "sus2", label: "sus2" },
  { value: "sus4", label: "sus4" },
  { value: "add9", label: "add9" },
]

export const TUNING_LABEL: Record<ChordTuning, string> = { padrao: "afinação padrão", "drop-d": "Drop D" }

/**
 * Escolha de acorde para um espaço do compasso: tipo + nota, e os desenhos
 * gerados que valem na afinação da progressão.
 */
export function ChordPicker({
  open,
  title,
  tuning,
  current,
  onPick,
  onClose,
}: {
  open: boolean
  title: string
  tuning: ChordTuning
  current: string | null
  onPick: (chordId: string) => void
  onClose: () => void
}) {
  const currentChord = current ? findChord(current) : undefined
  const [quality, setQuality] = useState<ChordQuality>(currentChord?.quality ?? "power")
  const [root, setRoot] = useState<number>(currentChord?.root ?? (tuning === "drop-d" ? 2 : 4))
  const options = listChords({ tuning, quality, root })

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-bold">Escolher acorde</DialogTitle>
          <DialogDescription>
            {title}. Aparecem só os desenhos que funcionam em {TUNING_LABEL[tuning]}.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          <Label id="picker-type">Tipo</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="picker-type"
            value={quality}
            onValueChange={(v) => v && setQuality(v as ChordQuality)}
            className="flex-wrap"
          >
            {QUALITIES.map((q) => (
              <ToggleGroupItem key={q.value} value={q.value} className="h-10 px-4">
                {q.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2">
          <Label>Nota</Label>
          <NotePicker value={root} onChange={(pc) => pc !== null && setRoot(pc)} />
        </div>

        {options.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground">
            Não há desenho desse acorde em {TUNING_LABEL[tuning]}. Troque o tipo ou a nota.
          </p>
        ) : (
          <div className="flex flex-wrap gap-4">
            {options.map((chord) => {
              const selected = chord.id === current
              return (
                <div key={chord.id} className="flex w-44 flex-col items-stretch gap-2">
                  <ChordCard chord={chord} size="md" playable showPosition highlight={selected} className="w-full" />
                  <Button variant={selected ? "secondary" : "default"} onClick={() => onPick(chord.id)}>
                    {selected && <CheckIcon data-icon="inline-start" />}
                    {selected ? "Escolhido" : "Usar este"}
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
