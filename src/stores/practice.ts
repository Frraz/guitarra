/**
 * Histórico de prática, salvo na conta: tempo tocado por dia, última
 * progressão aberta e exercícios marcados como dominados.
 */
import { create } from "zustand"
import { persist } from "zustand/middleware"

import { accountStorage } from "@/lib/account-storage"

type PracticeState = {
  lastProgressionId: string | null
  /** segundos tocados por dia ("2026-11-25" → 840) */
  secondsByDay: Record<string, number>
  /** exercícios que o usuário marcou como dominados */
  mastered: Record<string, true>
  /** blocos do Treino do dia concluídos ("2026-11-28" → ["tecnica", "ritmo"]) */
  routineByDay: Record<string, string[]>
  /** jogo Notas do braço: melhor sequência de acertos e totais */
  noteGame: { best: number; correct: number; total: number }

  setLastProgression: (id: string) => void
  addSeconds: (seconds: number, day?: string) => void
  setMastered: (id: string, value: boolean) => void
  toggleRoutineBlock: (block: string, day?: string) => void
  recordNoteAnswer: (correct: boolean, streak: number) => void
}

/** Data local no formato AAAA-MM-DD. */
export function dayKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number)
  return dayKey(new Date(y, m - 1, d + delta))
}

/** um dia conta para a sequência a partir de 1 minuto de prática */
export const STREAK_MIN_SECONDS = 60

/**
 * Dias seguidos de prática, terminando hoje. Se ainda não praticou hoje, a
 * sequência de ontem continua valendo (só zera se passar um dia inteiro).
 */
export function practiceStreak(secondsByDay: Record<string, number>, today = dayKey()): number {
  const practiced = (day: string) => (secondsByDay[day] ?? 0) >= STREAK_MIN_SECONDS
  let day = practiced(today) ? today : shiftDay(today, -1)
  let streak = 0
  while (practiced(day)) {
    streak++
    day = shiftDay(day, -1)
  }
  return streak
}

/** Segundos dos últimos `days` dias, do mais antigo para hoje. */
export function lastDays(secondsByDay: Record<string, number>, days = 7, today = dayKey()) {
  return Array.from({ length: days }, (_, i) => {
    const day = shiftDay(today, i - (days - 1))
    return { day, seconds: secondsByDay[day] ?? 0 }
  })
}

/** Exercício concluído: chegou à meta de BPM ou foi marcado como dominado. */
export function isDone(
  progression: { id: string; bpm: { goal: number } },
  bpms: Record<string, number>,
  mastered: Record<string, true>
): boolean {
  return Boolean(mastered[progression.id]) || (bpms[progression.id] ?? 0) >= progression.bpm.goal
}

export const usePractice = create<PracticeState>()(
  persist(
    (set) => ({
      lastProgressionId: null,
      secondsByDay: {},
      mastered: {},
      routineByDay: {},
      noteGame: { best: 0, correct: 0, total: 0 },

      setLastProgression: (id) => set({ lastProgressionId: id }),
      addSeconds: (seconds, day = dayKey()) =>
        set((s) => ({ secondsByDay: { ...s.secondsByDay, [day]: (s.secondsByDay[day] ?? 0) + seconds } })),
      setMastered: (id, value) =>
        set((s) => {
          const mastered = { ...s.mastered }
          if (value) mastered[id] = true
          else delete mastered[id]
          return { mastered }
        }),
      toggleRoutineBlock: (block, day = dayKey()) =>
        set((s) => {
          const done = s.routineByDay[day] ?? []
          const next = done.includes(block) ? done.filter((b) => b !== block) : [...done, block]
          return { routineByDay: { ...s.routineByDay, [day]: next } }
        }),
      recordNoteAnswer: (correct, streak) =>
        set((s) => ({
          noteGame: {
            best: Math.max(s.noteGame.best, streak),
            correct: s.noteGame.correct + (correct ? 1 : 0),
            total: s.noteGame.total + 1,
          },
        })),
    }),
    {
      name: "guitarra:pratica",
      storage: accountStorage,
      // v2 adicionou o Treino do dia e o jogo das notas (os padrões entram na mesclagem)
      version: 2,
      migrate: (persisted) => persisted as PracticeState,
    }
  )
)
