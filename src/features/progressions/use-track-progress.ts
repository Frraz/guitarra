import { isDone, usePractice } from "@/stores/practice"
import { useSettings } from "@/stores/settings"

import type { Track } from "./trilhas"

/** Progresso de uma trilha: exercícios concluídos / total. */
export function useTrackProgress(track: Track) {
  const bpms = useSettings((s) => s.progressionBpms)
  const mastered = usePractice((s) => s.mastered)
  const done = track.progressions.filter((p) => isDone(p, bpms, mastered)).length
  return { done, total: track.progressions.length }
}
