/**
 * Todas as progressões do app, de todas as coleções, buscáveis por id.
 */
import { useEffect } from "react"

import { loadMyProgressions, useMyProgressions } from "./my-progressions"
import { PDF_PROGRESSIONS, type Collection, type Progression } from "./progressions"
import { TRACK_PROGRESSIONS } from "./trilhas"

export const STATIC_PROGRESSIONS: Progression[] = [...TRACK_PROGRESSIONS, ...PDF_PROGRESSIONS]

export const COLLECTION_NAMES: Record<Collection, string> = {
  trilha: "Trilhas",
  pdf: "Acordes abertos (PDF)",
  minhas: "Minhas progressões",
}

/** Progressão pelo id (inclui as suas, carregadas do arquivo). */
/** Link da lista de onde a progressão veio (aba e trilha). */
export function listHref(progression: Progression) {
  if (progression.track === "improviso") return "/solo?aba=improviso"
  if (progression.collection === "trilha" && progression.track) return `/progressoes?aba=trilha&trilha=${progression.track}`
  return `/progressoes?aba=${progression.collection}`
}

export function useProgression(id: string | undefined): { progression?: Progression; loading: boolean } {
  const { status, items } = useMyProgressions()
  const isMine = Boolean(id?.startsWith("minha-"))

  useEffect(() => {
    if (isMine) void loadMyProgressions()
  }, [isMine])

  if (!id) return { loading: false }
  const found = STATIC_PROGRESSIONS.find((p) => p.id === id) ?? items.find((p) => p.id === id)
  return { progression: found, loading: !found && isMine && (status === "idle" || status === "loading") }
}

/** Progressões vizinhas dentro da mesma coleção ou trilha (para os botões Anterior/Próxima). */
export function siblings(progression: Progression, mine: Progression[]) {
  const list =
    progression.collection === "minhas"
      ? mine
      : STATIC_PROGRESSIONS.filter((p) => p.collection === progression.collection && p.track === progression.track)
  const i = list.findIndex((p) => p.id === progression.id)
  return { prev: i > 0 ? list[i - 1] : undefined, next: i >= 0 ? list[i + 1] : undefined }
}
