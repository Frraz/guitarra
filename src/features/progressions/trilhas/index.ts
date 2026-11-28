/**
 * Todas as trilhas do app, na ordem em que aparecem.
 */
import type { Progression, TrackId } from "../progressions"
import { ABERTOS } from "./abertos"
import { HARMONIA } from "./harmonia"
import { IMPROVISO } from "./improviso"
import { LEVADAS } from "./levadas"
import { LOUVOR } from "./louvor"
import { MAO_DIREITA } from "./mao-direita"
import { ROCK } from "./rock"
import type { Level, Track } from "./types"

export type { Level, Stage, Track } from "./types"
export { STAGES, stageName } from "./types"

export const TRACKS: Track[] = [MAO_DIREITA, LEVADAS, ROCK, ABERTOS, LOUVOR, HARMONIA, IMPROVISO]

/** Trilhas de uma seção do app (Progressões ou Solo). */
export function tracksIn(section: Track["section"]): Track[] {
  return TRACKS.filter((t) => t.section === section)
}

/** Todos os exercícios de todas as trilhas. */
export const TRACK_PROGRESSIONS: Progression[] = TRACKS.flatMap((t) => t.progressions)

export function getTrack(id: string | null | undefined): Track | undefined {
  return TRACKS.find((t) => t.id === id)
}

export function trackOf(progression: Pick<Progression, "track">): Track | undefined {
  return progression.track ? getTrack(progression.track) : undefined
}

/** Nível da trilha a que o exercício pertence. */
export function levelOf(progression: Pick<Progression, "track" | "level">): Level | undefined {
  const track = trackOf(progression)
  return track && progression.level ? track.levels[progression.level - 1] : undefined
}

export const TRACK_IDS = TRACKS.map((t) => t.id) satisfies TrackId[]
