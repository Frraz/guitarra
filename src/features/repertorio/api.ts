/**
 * Acesso à API do repertório (server/repertorio-api.ts) e cache da lista.
 */
import { create } from "zustand"

import { summarize, type Song, type SongSummary, type StemId } from "./model"
import { parseSong } from "./validation"

const API = "/api/repertorio"

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, init)
  } catch {
    throw new Error("O servidor do app não respondeu. Confira a conexão e tente de novo.")
  }
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const message = data && typeof data === "object" && "erro" in data ? String(data.erro) : `Erro ${res.status}`
    throw new Error(message)
  }
  return data as T
}

type ListState = {
  status: "idle" | "loading" | "ready" | "error"
  error: string | null
  items: SongSummary[]
}

export const useRepertorio = create<ListState>(() => ({ status: "idle", error: null, items: [] }))

export async function loadRepertorio(force = false) {
  const { status } = useRepertorio.getState()
  if (!force && (status === "loading" || status === "ready")) return
  useRepertorio.setState({ status: "loading", error: null })
  try {
    const items = await request<SongSummary[]>(API)
    useRepertorio.setState({ status: "ready", items })
  } catch (error) {
    useRepertorio.setState({ status: "error", error: (error as Error).message })
  }
}

function upsertSummary(song: Song) {
  const summary = summarize(song)
  useRepertorio.setState((s) => ({
    items: [summary, ...s.items.filter((i) => i.id !== song.id)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  }))
}

export async function fetchSong(id: string): Promise<Song> {
  return parseSong(await request<unknown>(`${API}/${encodeURIComponent(id)}`))
}

/** Grava a música (atualiza a data de alteração). */
export async function saveSong(song: Song): Promise<Song> {
  const next = { ...song, updatedAt: new Date().toISOString() }
  // valida antes de mandar: o erro aparece com a mesma mensagem do servidor, sem ida e volta
  parseSong(next)
  const saved = parseSong(
    await request<unknown>(`${API}/${encodeURIComponent(song.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    })
  )
  upsertSummary(saved)
  return saved
}

export async function deleteSong(id: string) {
  await request(`${API}/${encodeURIComponent(id)}`, { method: "DELETE" })
  useRepertorio.setState((s) => ({ items: s.items.filter((i) => i.id !== id) }))
}

export const audioUrl = (id: string) => `${API}/${encodeURIComponent(id)}/audio`
export const stemUrl = (id: string, stem: StemId) => `${API}/${encodeURIComponent(id)}/faixas/${stem}.mp3`

export async function uploadAudio(id: string, file: Blob): Promise<{ ext: string; size: number }> {
  return request(audioUrl(id), { method: "PUT", body: file, headers: { "Content-Type": "application/octet-stream" } })
}

export async function deleteAudio(id: string) {
  await request(audioUrl(id), { method: "DELETE" })
}

export type SeparationStatus = {
  state: "idle" | "queued" | "running" | "done" | "error"
  progress?: number
  error?: string
  stems?: StemId[]
  online?: boolean
}

export function separationStatus(id: string) {
  return request<SeparationStatus>(`${API}/${encodeURIComponent(id)}/separar`)
}

export function requestSeparation(id: string) {
  return request<SeparationStatus>(`${API}/${encodeURIComponent(id)}/separar`, { method: "POST" })
}

const sourceUrl = (id: string) => `${API}/${encodeURIComponent(id)}/fonte`

/** Guarda o arquivo do Guitar Pro de onde a tab veio (para trocar de pista depois). */
export async function uploadSource(id: string, bytes: Uint8Array) {
  await request(sourceUrl(id), {
    method: "PUT",
    body: new Blob([bytes as Uint8Array<ArrayBuffer>]),
    headers: { "Content-Type": "application/octet-stream" },
  })
}

/** O arquivo guardado, ou null se esta música não tem (importada antes de guardar o arquivo). */
export async function fetchSource(id: string): Promise<Uint8Array | null> {
  let res: Response
  try {
    res = await fetch(sourceUrl(id))
  } catch {
    throw new Error("O servidor do app não respondeu. Confira a conexão e tente de novo.")
  }
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Erro ${res.status} ao buscar o arquivo original.`)
  return new Uint8Array(await res.arrayBuffer())
}
