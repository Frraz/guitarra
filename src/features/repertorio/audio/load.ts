/**
 * Gravações: baixar, decodificar (uma vez por sessão) e calcular a forma de
 * onda. O áudio decodificado fica em memória para trocar de tela sem esperar.
 */
import { useEffect, useState } from "react"

import { getAudioContext } from "@/lib/audio/audio-context"

import { audioUrl, stemUrl } from "../api"
import type { Song, StemId } from "../model"

const cache = new Map<string, Promise<AudioBuffer>>()

export function forgetAudio(id: string) {
  for (const key of cache.keys()) if (key.includes(`/${encodeURIComponent(id)}/`)) cache.delete(key)
}

async function fetchDecode(url: string): Promise<AudioBuffer> {
  const res = await fetch(url, { cache: "no-cache" })
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { erro?: string } | null
    throw new Error(data?.erro ?? `Não foi possível baixar o áudio (erro ${res.status}).`)
  }
  const bytes = await res.arrayBuffer()
  try {
    return await getAudioContext().decodeAudioData(bytes)
  } catch {
    throw new Error("O navegador não conseguiu abrir esse áudio. Tente um mp3 ou m4a.")
  }
}

export function loadBuffer(url: string, version: string | number): Promise<AudioBuffer> {
  const key = `${url}#${version}`
  let p = cache.get(key)
  if (!p) {
    p = fetchDecode(url)
    p.catch(() => cache.delete(key))
    cache.set(key, p)
  }
  return p
}

/** Decodifica um arquivo escolhido (antes de enviar), para conferir e medir a duração. */
export async function decodeFile(file: Blob): Promise<AudioBuffer> {
  try {
    return await getAudioContext().decodeAudioData(await file.arrayBuffer())
  } catch {
    throw new Error("Esse arquivo não parece ser um áudio que o navegador abre. Use mp3, m4a, ogg, wav ou flac.")
  }
}

/** Picos (0–1) em `buckets` fatias, mono. */
export function computePeaks(buffer: AudioBuffer, buckets = 1600): Float32Array {
  const out = new Float32Array(buckets)
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c))
  const size = Math.max(1, Math.floor(buffer.length / buckets))
  let max = 0
  for (let b = 0; b < buckets; b++) {
    let peak = 0
    const start = b * size
    const end = Math.min(buffer.length, start + size)
    // amostra salteada: rápido mesmo em músicas longas
    for (let i = start; i < end; i += 4) {
      let v = 0
      for (const ch of channels) v += Math.abs(ch[i])
      v /= channels.length
      if (v > peak) peak = v
    }
    out[b] = peak
    if (peak > max) max = peak
  }
  if (max > 0) for (let b = 0; b < buckets; b++) out[b] /= max
  return out
}

export type SongAudio = {
  status: "none" | "loading" | "ready" | "error"
  error: string | null
  original?: AudioBuffer
  stems: Partial<Record<StemId, AudioBuffer>>
  peaks: Float32Array | null
  duration: number
}

/** Carrega a gravação (e as faixas, quando pedidas) da música. */
export function useSongAudio(song: Song | null, wantStems: boolean): SongAudio {
  const [state, setState] = useState<SongAudio>({ status: "none", error: null, stems: {}, peaks: null, duration: 0 })
  const file = song?.audio?.kind === "file" ? song.audio : null
  const id = song?.id
  const version = file ? `${file.size}-${file.duration}` : ""
  const stemsKey = file && wantStems ? (file.stems ?? []).join(",") : ""

  useEffect(() => {
    if (!id || !version) {
      // sem gravação: volta ao estado vazio (sincroniza com a música trocada)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState({ status: "none", error: null, stems: {}, peaks: null, duration: 0 })
      return
    }
    let cancelled = false
    setState((s) => ({ ...s, status: "loading", error: null }))
    ;(async () => {
      try {
        const original = await loadBuffer(audioUrl(id), version)
        const stems: Partial<Record<StemId, AudioBuffer>> = {}
        if (stemsKey) {
          const list = stemsKey.split(",") as StemId[]
          const buffers = await Promise.all(list.map((s) => loadBuffer(stemUrl(id, s), version)))
          list.forEach((s, k) => (stems[s] = buffers[k]))
        }
        if (cancelled) return
        setState({ status: "ready", error: null, original, stems, peaks: computePeaks(original), duration: original.duration })
      } catch (e) {
        if (!cancelled) setState({ status: "error", error: (e as Error).message, stems: {}, peaks: null, duration: 0 })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [id, version, stemsKey])

  return state
}

export function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, "0")}`
}
