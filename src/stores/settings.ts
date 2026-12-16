/**
 * Preferências do usuário, salvas na conta (server: /api/conta/estado).
 */
import { create } from "zustand"
import { persist } from "zustand/middleware"

import { accountStorage } from "@/lib/account-storage"

import { DEFAULT_A4 } from "@/lib/music/notes"
import { DEFAULT_TUNING_ID } from "@/features/tuner/tunings"

export type TunerMode = "auto" | "manual" | "cromatico"
export type Sensitivity = "baixa" | "media" | "alta"
/** canal da entrada de áudio: automático (o que tiver sinal) ou fixo */
export type InputChannel = "auto" | "esquerdo" | "direito"
export type TimeSignature = "2/4" | "3/4" | "4/4" | "6/8"
/** notas por tempo: 1 semínima, 2 colcheias, 3 tercinas, 4 semicolcheias, 6 sextinas */
export type Subdivision = 1 | 2 | 3 | 4 | 6
export type ClickSound = "madeira" | "bip"
/** som da guitarra no player de progressões */
export type GuitarSound = "off" | "troca" | "levada"
/** exercícios de solo: o app toca as notas junto ou só o clique */
export type LeadPlayback = "junto" | "clique"
/** duração do Treino do dia, em minutos */
export type RoutineMinutes = 15 | 30 | 60

/** Jogo das notas: modo, região do braço e se entram ♯/♭. */
export type NoteGamePrefs = {
  mode: "qual" | "ache"
  rangeId: string
  naturals: boolean
}

/** "Subir sozinho": o BPM do exercício sobe a cada tantas voltas até a meta. */
export type AutoSpeed = { enabled: boolean; step: number; everyLoops: number }

export const BPM_MIN = 30
export const BPM_MAX = 250
export const A4_MIN = 432
export const A4_MAX = 446

export type TrainerSettings = {
  enabled: boolean
  /** BPM somados a cada etapa */
  step: number
  /** a cada quantos compassos sobe */
  everyBars: number
  /** BPM onde o treino para de subir */
  target: number
}

type SettingsState = {
  // afinador
  tuningId: string
  tunerMode: TunerMode
  manualString: number
  a4: number
  sensitivity: Sensitivity
  /** entrada de áudio escolhida ("" = padrão do sistema) */
  inputDeviceId: string
  /** nome da entrada, para reencontrá-la se o id mudar (o navegador troca ids às vezes) */
  inputDeviceLabel: string
  inputChannel: InputChannel
  /** ganho digital da entrada, em dB (0 a 24) */
  inputGainDb: number

  // metrônomo
  bpm: number
  timeSignature: TimeSignature
  subdivision: Subdivision
  accent: boolean
  volume: number
  sound: ClickSound
  countInBars: 0 | 1 | 2
  trainer: TrainerSettings

  // progressões
  /** BPM salvo por progressão (id → BPM); sem valor, usa o BPM inicial dela */
  progressionBpms: Record<string, number>
  guitarSound: GuitarSound
  /** afinação da guitarra para as progressões: "original" (a de cada exercício) ou o id de uma afinação de prática */
  practiceTuning: string
  /** tom escolhido por exercício: semitons a partir do tom original (id → delta) */
  progressionKeys: Record<string, number>
  /** mostrar os graus (I, IV, V…) embaixo dos acordes */
  showDegrees: boolean
  autoSpeed: AutoSpeed
  /** "o clique some" em compassos alternados, nos players */
  gapClick: boolean
  leadPlayback: LeadPlayback
  routineMinutes: RoutineMinutes
  noteGamePrefs: NoteGamePrefs
  /** sons curtos de acerto/erro e de corda afinada */
  uiSounds: boolean

  set: (patch: Partial<Omit<SettingsState, "set">>) => void
  setBpm: (bpm: number) => void
  setProgressionBpm: (id: string, bpm: number) => void
  setProgressionKey: (id: string, delta: number) => void
  setTrainer: (patch: Partial<TrainerSettings>) => void
  setAutoSpeed: (patch: Partial<AutoSpeed>) => void
}

export const clampBpm = (bpm: number) =>
  Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm)))

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      tuningId: DEFAULT_TUNING_ID,
      tunerMode: "auto",
      manualString: 0,
      a4: DEFAULT_A4,
      sensitivity: "media",
      inputDeviceId: "",
      inputDeviceLabel: "",
      inputChannel: "auto",
      inputGainDb: 0,

      bpm: 80,
      timeSignature: "4/4",
      subdivision: 1,
      accent: true,
      volume: 0.8,
      sound: "madeira",
      countInBars: 1,
      trainer: { enabled: false, step: 5, everyBars: 4, target: 120 },

      progressionBpms: {},
      guitarSound: "levada",
      practiceTuning: "original",
      progressionKeys: {},
      showDegrees: true,
      autoSpeed: { enabled: false, step: 5, everyLoops: 2 },
      gapClick: false,
      leadPlayback: "junto",
      routineMinutes: 30,
      noteGamePrefs: { mode: "qual", rangeId: "graves", naturals: true },
      uiSounds: true,

      set: (patch) => set(patch),
      setBpm: (bpm) => set({ bpm: clampBpm(bpm) }),
      setProgressionBpm: (id, bpm) =>
        set((s) => ({
          progressionBpms: { ...s.progressionBpms, [id]: clampBpm(bpm) },
        })),
      setProgressionKey: (id, delta) =>
        set((s) => {
          const progressionKeys = { ...s.progressionKeys }
          if (delta === 0) delete progressionKeys[id]
          else progressionKeys[id] = delta
          return { progressionKeys }
        }),
      setTrainer: (patch) =>
        set((s) => ({ trainer: { ...s.trainer, ...patch } })),
      setAutoSpeed: (patch) =>
        set((s) => ({ autoSpeed: { ...s.autoSpeed, ...patch } })),
    }),
    {
      name: "guitarra:settings",
      storage: accountStorage,
      // v3 adicionou practiceTuning, v4 a entrada de áudio e v5 tom, graus, treino e solo
      // (valores padrão entram sozinhos na mesclagem)
      version: 5,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Record<string, unknown>
        if (version < 2) {
          // v1 tinha um BPM único para todas as progressões e um liga/desliga do som
          state.guitarSound = state.chordSound ? "troca" : "levada"
          state.progressionBpms = {}
          delete state.chordSound
          delete state.progressionBpm
        }
        return state as unknown as SettingsState
      },
    }
  )
)
