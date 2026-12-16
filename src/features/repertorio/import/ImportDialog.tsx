import { useId, useMemo, useRef, useState } from "react"
import { FileMusicIcon, LoaderCircleIcon, TriangleAlertIcon, UploadIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Segmented } from "@/components/ui/segmented"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

import type { Measure, Song } from "../model"
import { tuningName } from "../tunings"
import { parseAsciiTab, tuningFromLabels } from "./ascii"
import { convertTrack, readScoreFile, type LoadedScore } from "./guitarpro"

export type ImportResult = {
  measures: Measure[]
  meta: Partial<Pick<Song, "title" | "artist" | "tuning" | "capo" | "bpm" | "ts">>
  warnings: string[]
}

const ACCEPT = ".gp,.gp3,.gp4,.gp5,.gpx,.xml,.musicxml"
const MAX_FILE = 20 * 1024 * 1024

/**
 * Importar tablatura: arquivo do Guitar Pro (o formato que os sites de tab
 * oferecem para baixar) ou texto colado. Dá para trazer só um trecho
 * (uma seção, um solo) escolhendo os compassos.
 */
export function ImportDialog({
  open,
  onClose,
  onImport,
  purpose,
}: {
  open: boolean
  onClose: () => void
  onImport: (result: ImportResult) => void | Promise<void>
  /** "nova" = cria uma música; "trecho" = entra na música aberta */
  purpose: "nova" | "trecho"
}) {
  const [mode, setMode] = useState<"arquivo" | "texto">("arquivo")
  const [loaded, setLoaded] = useState<LoadedScore | null>(null)
  const [fileName, setFileName] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [track, setTrack] = useState(0)
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(1)
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const ids = { from: useId(), to: useId(), text: useId(), track: useId() }

  const ascii = useMemo(() => (mode === "texto" && text.trim() ? parseAsciiTab(text) : null), [mode, text])

  const reset = () => {
    setLoaded(null)
    setFileName("")
    setError(null)
    setText("")
  }

  const pickFile = async (file: File) => {
    setError(null)
    if (file.size > MAX_FILE) return setError("Arquivo grande demais (máximo 20 MB).")
    setLoading(true)
    setFileName(file.name)
    try {
      const result = await readScoreFile(new Uint8Array(await file.arrayBuffer()))
      const usable = result.tracks.find((t) => t.usable)
      if (!usable) throw new Error("O arquivo não tem nenhuma pista de guitarra de 6 cordas.")
      setLoaded(result)
      setTrack(usable.index)
      setFrom(1)
      setTo(result.bars)
    } catch (e) {
      setLoaded(null)
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const sections = loaded?.sections ?? []
  const sectionRanges = sections.map((s, k) => ({
    name: s.name,
    from: s.bar + 1,
    to: (sections[k + 1]?.bar ?? loaded!.bars) as number,
  }))

  const validRange = loaded && from >= 1 && to >= from && to <= loaded.bars
  const canImport = mode === "arquivo" ? Boolean(validRange) : Boolean(ascii?.measures.length)

  const confirm = async () => {
    setBusy(true)
    try {
      if (mode === "arquivo" && loaded) {
        const r = convertTrack(loaded, track, from - 1, to - 1)
        await onImport({
          measures: r.measures,
          meta: {
            title: loaded.title || fileName.replace(/\.[^.]+$/, ""),
            artist: loaded.artist || undefined,
            tuning: r.tuning,
            capo: r.capo,
            bpm: r.bpm,
            ts: r.ts,
          },
          warnings: r.warnings,
        })
      } else if (ascii) {
        const tuning = ascii.labels ? tuningFromLabels(ascii.labels) : null
        await onImport({
          measures: ascii.measures,
          meta: { tuning: tuning ?? undefined, ts: [4, 4] },
          warnings: ascii.warnings,
        })
      }
      reset()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          reset()
          onClose()
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-bold">
            {purpose === "nova" ? "Importar tablatura" : "Importar um trecho"}
          </DialogTitle>
          <DialogDescription>
            {purpose === "nova"
              ? "Traga a música inteira ou só a parte que interessa. Depois é só editar do seu jeito."
              : "Os compassos entram depois do compasso selecionado no editor."}
          </DialogDescription>
        </DialogHeader>

        <Segmented
          value={mode}
          onValueChange={(v) => {
            setMode(v as "arquivo" | "texto")
            setError(null)
          }}
          aria-label="De onde vem a tablatura"
          options={[
            { value: "arquivo", label: "Arquivo Guitar Pro" },
            { value: "texto", label: "Colar texto" },
          ]}
        />

        {mode === "arquivo" ? (
          <div className="flex flex-col gap-5">
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void pickFile(f)
                e.target.value = ""
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const f = e.dataTransfer.files[0]
                if (f) void pickFile(f)
              }}
              className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-rail/50 px-6 py-8 text-center transition-colors outline-none hover:border-primary/60 hover:bg-rail focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {loading ? (
                <LoaderCircleIcon className="size-7 animate-spin text-primary" aria-hidden />
              ) : (
                <FileMusicIcon className="size-7 text-primary" aria-hidden />
              )}
              <span className="font-semibold">{fileName || "Escolher arquivo ou arrastar aqui"}</span>
              <span className="max-w-[52ch] text-sm text-muted-foreground">
                Guitar Pro (.gp, .gp5, .gpx…) ou MusicXML. Sites de tablatura costumam oferecer o download nesse formato.
              </span>
            </button>

            {loaded && (
              <div className="flex flex-col gap-5">
                <p className="text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">{loaded.title || fileName}</span>
                  {loaded.artist && ` · ${loaded.artist}`} · {loaded.bars} compassos · {loaded.tempo} BPM
                </p>
                <div className="flex flex-col gap-2">
                  <Label htmlFor={ids.track}>Pista</Label>
                  <Select value={String(track)} onValueChange={(v) => setTrack(Number(v))}>
                    <SelectTrigger id={ids.track} className="h-10! w-full text-base">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {loaded.tracks.map((t) => (
                        <SelectItem key={t.index} value={String(t.index)} disabled={!t.usable}>
                          {t.name}
                          {!t.usable && <span className="text-muted-foreground">({t.reason})</span>}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Afinação: {tuningName([...loaded.score.tracks[track].staves[0].stringTuning.tunings].reverse())}
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  <span className="text-sm font-medium">Trecho</span>
                  <div className="flex flex-wrap gap-2">
                    <RangeChip active={from === 1 && to === loaded.bars} onClick={() => (setFrom(1), setTo(loaded.bars))}>
                      Música inteira
                    </RangeChip>
                    {sectionRanges.map((s) => (
                      <RangeChip
                        key={`${s.name}-${s.from}`}
                        active={from === s.from && to === s.to}
                        onClick={() => (setFrom(s.from), setTo(s.to))}
                      >
                        {s.name}
                        <span className="text-muted-foreground tabular-nums">
                          {s.from}–{s.to}
                        </span>
                      </RangeChip>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={ids.from} className="text-xs text-muted-foreground">
                        Do compasso
                      </Label>
                      <Input
                        id={ids.from}
                        type="number"
                        min={1}
                        max={loaded.bars}
                        value={from}
                        onChange={(e) => setFrom(Number(e.target.value))}
                        className="w-28 tabular-nums"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={ids.to} className="text-xs text-muted-foreground">
                        até o
                      </Label>
                      <Input
                        id={ids.to}
                        type="number"
                        min={from}
                        max={loaded.bars}
                        value={to}
                        onChange={(e) => setTo(Number(e.target.value))}
                        className="w-28 tabular-nums"
                      />
                    </div>
                    <span className="pb-2 text-sm text-muted-foreground">
                      {validRange ? `${to - from + 1} compassos` : "Intervalo inválido"}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Label htmlFor={ids.text}>Tablatura em texto</Label>
            <textarea
              id={ids.text}
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              placeholder={"e|-----------0---|\nB|-------1-------|\nG|-----2---------|\nD|---2-----------|\nA|-0-------------|\nE|---------------|"}
              className="min-h-56 w-full rounded-lg border border-input bg-rail/60 p-3 font-mono text-sm leading-snug outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            {ascii && (
              <div className="flex flex-col gap-1 text-sm">
                <p className={cn(ascii.measures.length ? "text-in-tune" : "text-muted-foreground")}>
                  {ascii.measures.length} compasso{ascii.measures.length === 1 ? "" : "s"} encontrado
                  {ascii.measures.length === 1 ? "" : "s"}
                  {ascii.labels && ` · afinação ${ascii.labels.join(" ")}`}
                </p>
                {ascii.warnings.map((w) => (
                  <p key={w} className="text-muted-foreground">
                    {w}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => void confirm()} disabled={!canImport || busy}>
            {busy ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}
            {purpose === "nova" ? "Importar e editar" : "Inserir trecho"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RangeChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        active ? "border-primary/60 bg-primary/12 font-semibold text-primary" : "border-border bg-surface-2/70 hover:bg-surface-3"
      )}
    >
      {children}
    </button>
  )
}
