import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { portugueseName, prettyName } from "@/lib/music/notes"
import { NOTE_SPELLING } from "@/features/chords/shapes"

/** Escolha de nota (C … B), com opção "Todas". */
export function NotePicker({
  value,
  onChange,
  allowAll = false,
  label = "Nota",
}: {
  value: number | null
  onChange: (pc: number | null) => void
  allowAll?: boolean
  label?: string
}) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      aria-label={label}
      value={value === null ? "todas" : String(value)}
      onValueChange={(v) => {
        if (!v) return
        onChange(v === "todas" ? null : Number(v))
      }}
      className="flex-wrap"
    >
      {allowAll && (
        <ToggleGroupItem value="todas" className="h-10 px-3">
          Todas
        </ToggleGroupItem>
      )}
      {NOTE_SPELLING.map((n, pc) => (
        <ToggleGroupItem
          key={n}
          value={String(pc)}
          className="h-10 min-w-11 font-display text-lg font-bold"
          title={portugueseName(n)}
          aria-label={portugueseName(n)}
        >
          {prettyName(n)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
