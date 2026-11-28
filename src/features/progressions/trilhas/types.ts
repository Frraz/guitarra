/**
 * Estrutura comum das trilhas: níveis com dicas e uma fábrica de exercícios.
 */
import type { ChordTuning } from "@/features/chords/chords"

import type { Meter, PatternId } from "../patterns"
import type { Progression, ProgressionScale, Tone, TrackId } from "../progressions"

/** Estágio do guitarrista, do primeiro dia ao nível profissional. */
export type Stage = "iniciante" | "basico" | "intermediario" | "avancado" | "profissional"

export const STAGES: { id: Stage; name: string }[] = [
  { id: "iniciante", name: "Iniciante" },
  { id: "basico", name: "Básico" },
  { id: "intermediario", name: "Intermediário" },
  { id: "avancado", name: "Avançado" },
  { id: "profissional", name: "Profissional" },
]

export const stageName = (stage: Stage) => STAGES.find((s) => s.id === stage)!.name

export type Level = {
  level: number
  stage: Stage
  title: string
  goal: string
  tips: string[]
  /** artistas que usam esse tipo de som (referência de estilo) */
  styleOf: string[]
}

export type Track = {
  id: TrackId
  /** onde a trilha aparece: na página de progressões ou na seção Solo */
  section: "progressoes" | "solo"
  name: string
  /** frase curta para os cartões da tela inicial */
  tagline: string
  description: string
  levels: Level[]
  progressions: Progression[]
}

export type ExerciseOptions = {
  tuning?: ChordTuning
  tone?: Tone
  key?: string
  scale?: ProgressionScale
  meter?: Meter
}

/**
 * Cria a função `ex(nível, número, …)` de uma trilha. O id é `<prefixo><nível>-<número>`
 * (a trilha de rock usa "t", mantendo os ids antigos e os BPMs salvos).
 */
export function exerciseFactory(track: TrackId, prefix: string, levels: Level[]) {
  return (
    level: number,
    n: number,
    title: string,
    measures: string[][],
    patternId: PatternId,
    bpm: [number, number],
    goal: string,
    { tuning = "padrao", tone, key, scale, meter }: ExerciseOptions = {}
  ): Progression => ({
    id: `${prefix}${level}-${n}`,
    title,
    collection: "trilha",
    track,
    tuning,
    tone,
    key,
    scale,
    meter,
    measures,
    patternId,
    bpm: { start: bpm[0], goal: bpm[1] },
    level,
    goal,
    styleOf: levels[level - 1].styleOf,
  })
}

/** Atalhos para os ids gerados no catálogo. */
export const r6 = (n: string) => `pc-r6-${n}`
export const r5 = (n: string) => `pc-r5-${n}`
export const dd = (n: string) => `pc-dropd-${n}`
/** pestanas: forma de Mi (raiz na 6ª) e de Lá (raiz na 5ª) */
export const barE = (n: string, q = "") => `bar-e${q}-${n}`
export const barA = (n: string, q = "") => `bar-a${q}-${n}`

export const E5 = r6("E")
export const A5 = r5("A")
export const D5 = "pc-r4-D"
/** Si menor (pestana na casa 2) e outros menores de pestana comuns */
export const Bm = barA("B", "m")
export const Fsm = barE("Fs", "m")
export const Csm = barA("Cs", "m")
