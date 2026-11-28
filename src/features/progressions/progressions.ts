/**
 * Modelo de progressão + as 12 progressões da página 2 do PDF.
 * Cada compasso é uma lista de ids de acorde (ver `chords/catalog.ts`);
 * com dois acordes no mesmo compasso, cada um dura metade.
 */
import { getChord, prettySymbol } from "@/features/chords/catalog"
import type { Chord, ChordTuning } from "@/features/chords/chords"

import type { ScaleType } from "@/lib/music/scales"

import type { Meter, PatternId } from "./patterns"

export type Collection = "pdf" | "trilha" | "minhas"

/** Timbre do som da guitarra no player: limpo ou com distorção. */
export type Tone = "limpo" | "drive"

export type TrackId = "mao-direita" | "levadas" | "rock" | "abertos" | "louvor" | "harmonia" | "improviso"

/** Escala sugerida para improvisar sobre a progressão (trilha de improviso). */
export type ProgressionScale = { type: ScaleType; root: number }

export type Progression = {
  id: string
  title: string
  collection: Collection
  tuning: ChordTuning
  measures: string[][]
  patternId: PatternId
  bpm: { start: number; goal: number }
  /**
   * compasso quando a levada serve para qualquer um ("acorde");
   * nas outras levadas o compasso é o da própria levada (ver `meterOf`)
   */
  meter?: Meter
  /** timbre; sem valor, power chords soam com distorção e o resto limpo */
  tone?: Tone
  /** trilha a que o exercício pertence */
  track?: TrackId
  /** tom da progressão (ex.: "G"), para exibir */
  key?: string
  /** nível dentro da trilha (1…) */
  level?: number
  /** objetivo do exercício */
  goal?: string
  /** bandas que usam esse tipo de som */
  styleOf?: string[]
  /** escala para improvisar por cima (mostrada no braço) */
  scale?: ProgressionScale
}

const pdf = (id: number, measures: string[][]): Progression => ({
  id: String(id),
  title: `Progressão ${id}`,
  collection: "pdf",
  tuning: "padrao",
  measures,
  patternId: "acorde",
  bpm: { start: 60, goal: 100 },
})

export const PDF_PROGRESSIONS: Progression[] = [
  pdf(1, [["D"], ["G"], ["A"], ["G"]]),
  pdf(2, [["Em"], ["Am"], ["Em"], ["D"]]),
  pdf(3, [["Am"], ["D"], ["Am"], ["E"]]),
  pdf(4, [["G"], ["Em"], ["C"], ["D"]]),
  pdf(5, [["E"], ["A"], ["D", "A"]]),
  pdf(6, [["Dm"], ["G"], ["C"], ["Am"]]),
  pdf(7, [["D", "C"], ["G"]]),
  pdf(8, [["G", "C"], ["D"]]),
  pdf(9, [["G", "D"], ["C"]]),
  pdf(10, [["Dm"], ["Am"], ["Em"], ["Am"]]),
  pdf(11, [["Am"], ["G"], ["Dm"], ["E"]]),
  pdf(12, [["G", "Am"], ["D", "Em"]]),
]

/** Acordes distintos na ordem em que aparecem. */
export function uniqueChords(progression: Pick<Progression, "measures">): string[] {
  return [...new Set(progression.measures.flat())]
}

/**
 * Símbolos dos acordes de um compasso, com acidentes tipográficos.
 * `chordOf` permite mostrar os acordes já convertidos para outra afinação.
 */
export function measureSymbols(measure: string[], chordOf: (id: string) => Chord = getChord): string[] {
  return measure.map((id) => prettySymbol(chordOf(id).symbol))
}

/** "| D | G | A | G |" — notação do PDF. */
export function formatProgression(progression: Pick<Progression, "measures">): string {
  return `| ${progression.measures.map((m) => measureSymbols(m).join(" ")).join(" | ")} |`
}
