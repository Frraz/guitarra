/**
 * Preferências do repertório, salvas na conta: as gerais (como ver a tab, o
 * timbre) e as de cada música (velocidade, tom, mixer), que voltam do jeito
 * que ficaram na última prática.
 */
import { create } from "zustand"
import { persist } from "zustand/middleware"

import { accountStorage } from "@/lib/account-storage"

import type { StemId } from "./model"

export type StemMix = { volume: number; mute: boolean; solo: boolean }

export type SongPrefs = {
  /** velocidade, 0.25 a 1.5 */
  speed: number
  /** semitons de transposição da gravação */
  semitones: number
  music: number
  useStems: boolean
  stems: Partial<Record<StemId, StemMix>>
  synth: number
  synthOn: boolean
  click: number
  clickOn: boolean
  countIn: 0 | 1 | 2
  /** última vez que praticou (ISO), para o "continuar" do Início */
  lastPlayed?: string
}

export const DEFAULT_SONG_PREFS: SongPrefs = {
  speed: 1,
  semitones: 0,
  music: 0.9,
  useStems: false,
  stems: {},
  synth: 0.7,
  synthOn: true,
  click: 0.6,
  clickOn: false,
  countIn: 1,
}

export type TabLabels = "casa" | "nota"
export type ViewMode = "pagina" | "palco"

type State = {
  labels: TabLabels
  view: ViewMode
  showFretboard: boolean
  distorted: boolean
  songs: Record<string, Partial<SongPrefs>>
  set: (patch: Partial<Omit<State, "set" | "setSong" | "songs">>) => void
  setSong: (id: string, patch: Partial<SongPrefs>) => void
}

export const useRepPrefs = create<State>()(
  persist(
    (set) => ({
      labels: "casa",
      view: "pagina",
      showFretboard: true,
      distorted: false,
      songs: {},
      set: (patch) => set(patch),
      setSong: (id, patch) => set((s) => ({ songs: { ...s.songs, [id]: { ...s.songs[id], ...patch } } })),
    }),
    { name: "guitarra-repertorio", version: 1, storage: accountStorage }
  )
)

export function songPrefs(id: string): SongPrefs {
  return { ...DEFAULT_SONG_PREFS, ...useRepPrefs.getState().songs[id] }
}

export function useSongPrefs(id: string): SongPrefs {
  const stored = useRepPrefs((s) => s.songs[id])
  return { ...DEFAULT_SONG_PREFS, ...stored }
}
