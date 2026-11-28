/**
 * Exercícios de solo (técnica e escalas): uma sequência de notas na tablatura,
 * tocada em loop com o metrônomo. Cada passo é uma nota ou uma pausa.
 */
import type { Subdivision } from "@/stores/settings"
import type { Tone } from "@/features/progressions/progressions"
import type { Level, Stage } from "@/features/progressions/trilhas"

import type { Pos } from "./fretboard"

/**
 * Técnica da nota:
 *  - "h" hammer-on e "p" pull-off (ligados: não palheta)
 *  - "/" slide (chega deslizando, não palheta)
 *  - "b" bend de um tom (soa a nota 2 casas acima)
 *  - "~" vibrato
 */
export type Technique = "h" | "p" | "/" | "b" | "~"

export type LeadNote = Pos & { tech?: Technique }

/** Passo da sequência: nota ou pausa (null). */
export type LeadStep = LeadNote | null

export type LeadArea = "tecnica" | "escalas"

export type LeadExercise = {
  id: string
  title: string
  area: LeadArea
  level: number
  stage: Stage
  goal: string
  /** notas por tempo */
  subdivision: Subdivision
  steps: LeadStep[]
  bpm: { start: number; goal: number }
  /** tônica (classe de nota) — os exercícios móveis podem ir para outro tom */
  root?: number
  movable: boolean
  /** escala/desenho mostrado no braço como fundo (opcional) */
  scaleLabel?: string
  tone?: Tone
}

export type LeadTrack = {
  id: LeadArea
  name: string
  tagline: string
  description: string
  levels: Level[]
  exercises: LeadExercise[]
}

export const SUBDIVISION_NAMES: Record<Subdivision, string> = {
  1: "Semínimas",
  2: "Colcheias",
  3: "Tercinas",
  4: "Semicolcheias",
  6: "Sextinas",
}

/** Tempos por volta (sempre compassos inteiros de 4/4). */
export function beatsOf(exercise: Pick<LeadExercise, "steps" | "subdivision">): number {
  return exercise.steps.length / exercise.subdivision
}

/** Ligados e slides não são palhetados. */
export const isPicked = (step: LeadStep) => step !== null && step.tech !== "h" && step.tech !== "p" && step.tech !== "/"

/**
 * Direção da palhetada alternada para cada passo (↓ ↑ ↓ ↑…), contando só as
 * notas palhetadas; null nas pausas e nos ligados.
 */
export function pickDirections(steps: LeadStep[]): ("down" | "up" | null)[] {
  let n = 0
  return steps.map((step) => {
    if (!isPicked(step)) return null
    return n++ % 2 === 0 ? "down" : "up"
  })
}

/** Fábrica de exercícios de uma trilha de solo. Completa o último compasso com pausas. */
export function leadFactory(area: LeadArea, prefix: string, levels: Level[]) {
  return (
    level: number,
    n: number,
    title: string,
    steps: LeadStep[],
    subdivision: Subdivision,
    bpm: [number, number],
    goal: string,
    { root, movable = root !== undefined, scaleLabel, tone }: Partial<Pick<LeadExercise, "root" | "movable" | "scaleLabel" | "tone">> = {}
  ): LeadExercise => {
    const bar = 4 * subdivision
    const padded = [...steps]
    while (padded.length % bar !== 0) padded.push(null)
    return {
      id: `${prefix}${level}-${n}`,
      title,
      area,
      level,
      stage: levels[level - 1].stage,
      goal,
      subdivision,
      steps: padded,
      bpm: { start: bpm[0], goal: bpm[1] },
      root,
      movable,
      scaleLabel,
      tone,
    }
  }
}
