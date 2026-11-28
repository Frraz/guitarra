import { Segmented } from "@/components/ui/segmented"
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
    <Segmented
      aria-label={label}
      value={value === null ? "todas" : String(value)}
      onValueChange={(v) => onChange(v === "todas" ? null : Number(v))}
      itemClassName="min-w-10"
      options={[
        ...(allowAll ? [{ value: "todas", label: "Todas" }] : []),
        ...NOTE_SPELLING.map((n, pc) => ({
          value: String(pc),
          label: (
            <span className="font-display text-lg font-bold">
              {prettyName(n)}
            </span>
          ),
          title: portugueseName(n),
          ariaLabel: portugueseName(n),
        })),
      ]}
    />
  )
}
