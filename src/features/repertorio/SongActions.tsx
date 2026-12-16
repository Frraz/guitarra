/**
 * Ações sobre uma música inteira: apagar, e trocar a pista (ou o trecho) do
 * arquivo do Guitar Pro de onde ela foi importada.
 */
import { useState } from "react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

import { deleteSong, fetchSource, saveSong, uploadSource } from "./api"
import { ImportDialog, type ImportPreset, type ImportResult } from "./import/ImportDialog"
import { readScoreFile } from "./import/guitarpro"
import { remapSync, type Song } from "./model"

export function DeleteSongDialog({
  song,
  open,
  onClose,
  onDeleted,
}: {
  song: { id: string; title: string; audio?: unknown }
  open: boolean
  onClose: () => void
  onDeleted?: () => void
}) {
  const [busy, setBusy] = useState(false)
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Apagar “{song.title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Somem a tablatura{song.audio ? ", a gravação e as faixas separadas" : ""}. Não dá para desfazer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={busy}
            onClick={async (e) => {
              e.preventDefault()
              setBusy(true)
              try {
                await deleteSong(song.id)
                toast(`“${song.title}” apagada.`)
                onClose()
                onDeleted?.()
              } catch (error) {
                toast.error((error as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            Apagar música
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Abre o diálogo de troca de pista; busca o arquivo guardado antes. */
export function useTrackSwitch(song: Song, onReplaced: (song: Song) => void) {
  const [preset, setPreset] = useState<ImportPreset | null>(null)
  const [opening, setOpening] = useState(false)
  const [round, setRound] = useState(0)

  const start = async () => {
    setOpening(true)
    try {
      const bytes = await fetchSource(song.id)
      const loaded = bytes ? await readScoreFile(bytes).catch(() => null) : null
      const src = song.source
      setPreset({
        loaded,
        bytes: loaded ? bytes : null,
        fileName: loaded ? (src?.name ?? "") : "",
        track: loaded && src ? src.track : (loaded?.tracks.find((t) => t.usable)?.index ?? 0),
        from: loaded && src ? src.from : 1,
        to: loaded && src ? Math.min(src.to, loaded.bars) : (loaded?.bars ?? 1),
      })
      setRound((n) => n + 1)
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setOpening(false)
    }
  }

  const replace = async (r: ImportResult) => {
    const shift = song.source && r.file ? r.file.source.from - song.source.from : 0
    const next: Song = {
      ...song,
      measures: r.measures,
      tuning: r.meta.tuning ?? song.tuning,
      capo: r.meta.capo ?? song.capo,
      bpm: r.meta.bpm ?? song.bpm,
      ts: r.meta.ts ?? song.ts,
      sync: remapSync(song.sync, shift, r.measures.length),
    }
    if (r.file) {
      next.source = r.file.source
      // arquivo escolhido agora (não é o que já estava guardado): guarda para a próxima troca
      if (r.file.bytes !== preset?.bytes) {
        await uploadSource(song.id, r.file.bytes).catch(() => {
          delete next.source
          toast("Não deu para guardar o arquivo; numa próxima troca será preciso escolhê-lo de novo.")
        })
      }
    }
    const saved = await saveSong(next)
    r.warnings.forEach((w) => toast(w))
    toast(r.file ? `Tablatura trocada: ${r.file.source.trackName}.` : "Tablatura trocada.")
    setPreset(null)
    onReplaced(saved)
  }

  const dialog = preset && (
    <ImportDialog key={round} open purpose="pista" preset={preset} onClose={() => setPreset(null)} onImport={replace} />
  )

  return { start, opening, dialog }
}
