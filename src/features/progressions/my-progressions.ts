/**
 * "Minhas progressões": lidas e gravadas no arquivo do projeto
 * (dados/minhas-progressoes.json) pela API local do servidor do app.
 */
import { create } from "zustand"

import { getPattern } from "./patterns"
import type { Progression } from "./progressions"
import { parseStoredProgressions, type StoredProgression } from "./validation"

const API = "/api/progressoes"

type State = {
  status: "idle" | "loading" | "ready" | "error"
  error: string | null
  items: Progression[]
}

export const useMyProgressions = create<State>(() => ({ status: "idle", error: null, items: [] }))

export function toProgression(s: StoredProgression): Progression {
  return { ...s, collection: "minhas", patternId: getPattern(s.patternId).id }
}

function toStored(p: Progression): StoredProgression {
  const stored: StoredProgression = {
    id: p.id,
    title: p.title,
    tuning: p.tuning,
    measures: p.measures,
    patternId: p.patternId,
    bpm: p.bpm,
  }
  if (p.meter && p.meter !== "4/4") stored.meter = p.meter
  if (p.tone) stored.tone = p.tone
  return stored
}

async function request(method: "GET" | "PUT", body?: StoredProgression[]): Promise<StoredProgression[]> {
  let res: Response
  try {
    res = await fetch(API, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error("O servidor do app não respondeu. Abra o Guitarra pelo atalho Iniciar Guitarra.")
  }
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const message = data && typeof data === "object" && "erro" in data ? String(data.erro) : `Erro ${res.status}`
    throw new Error(message)
  }
  return parseStoredProgressions(data)
}

/** Carrega a lista uma vez (chamadas repetidas não refazem a leitura). */
export async function loadMyProgressions(force = false) {
  const { status } = useMyProgressions.getState()
  if (!force && (status === "loading" || status === "ready")) return
  useMyProgressions.setState({ status: "loading", error: null })
  try {
    const list = await request("GET")
    useMyProgressions.setState({ status: "ready", items: list.map(toProgression) })
  } catch (error) {
    useMyProgressions.setState({ status: "error", error: (error as Error).message })
  }
}

async function persist(items: Progression[]) {
  const saved = await request("PUT", items.map(toStored))
  useMyProgressions.setState({ status: "ready", error: null, items: saved.map(toProgression) })
}

/** Cria ou atualiza uma progressão. Lança erro com mensagem legível se falhar. */
export async function saveMyProgression(progression: Progression) {
  const items = useMyProgressions.getState().items
  const exists = items.some((p) => p.id === progression.id)
  await persist(exists ? items.map((p) => (p.id === progression.id ? progression : p)) : [...items, progression])
}

export async function deleteMyProgression(id: string) {
  await persist(useMyProgressions.getState().items.filter((p) => p.id !== id))
}

export function newProgressionId() {
  return `minha-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}
