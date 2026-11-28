import { Label } from "@/components/ui/label"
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
import { parseNote, prettyName } from "@/lib/music/notes"
import { getTuning, PRACTICE_TUNINGS } from "@/features/tuner/tunings"
import { useSettings } from "@/stores/settings"

/** "E A D G B E" com acidentes tipográficos. */
export function tuningNotes(id: string) {
  return getTuning(id)
    .strings.map((s) => prettyName(parseNote(s).name))
    .join(" ")
}

const FAMILIES = [
  { family: "padrao", label: "Família padrão: mesmo desenho" },
  { family: "drop", label: "Drop: um dedo na 6ª corda" },
] as const

/** Afinação em que a guitarra está — vale para todas as progressões. */
export function GuitarTuningSelect({ id = "guitar-tuning" }: { id?: string }) {
  const value = useSettings((s) => s.practiceTuning)
  const set = useSettings((s) => s.set)

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Afinação da guitarra</Label>
      <Select value={value} onValueChange={(v) => set({ practiceTuning: v })}>
        <SelectTrigger id={id} className="h-10! w-full min-w-56 text-base">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-96">
          <SelectGroup>
            <SelectItem value="original">Original de cada exercício</SelectItem>
          </SelectGroup>
          {FAMILIES.map(({ family, label }) => (
            <SelectGroup key={family}>
              <SelectSeparator />
              <SelectLabel>{label}</SelectLabel>
              {PRACTICE_TUNINGS.filter(
                (t) => t.practice!.family === family
              ).map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  <span className="font-medium">{t.name}</span>
                  <span className="text-muted-foreground">
                    {tuningNotes(t.id)}
                  </span>
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
