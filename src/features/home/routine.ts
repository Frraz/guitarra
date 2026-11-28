/**
 * Treino do dia: monta uma rotina com os próximos exercícios pendentes de cada
 * área (técnica, mão direita, escalas, improviso ou harmonia, notas do braço),
 * com tempo sugerido para cada bloco. Função pura.
 */
import type { Progression } from "@/features/progressions/progressions"
import { getTrack, type Stage } from "@/features/progressions/trilhas"
import { LEAD_TRACKS } from "@/features/solo/library"
import type { LeadExercise } from "@/features/solo/model"
import { isDone } from "@/stores/practice"
import type { RoutineMinutes } from "@/stores/settings"

export type RoutineBlock = {
  id: "tecnica" | "ritmo" | "estilo" | "escalas" | "aplicar" | "notas"
  /** nome do bloco */
  name: string
  minutes: number
  /** o que fazer, em uma frase */
  hint: string
  href: string
  /** exercício sugerido */
  item?: { title: string; stage: Stage }
}

type Progress = { bpms: Record<string, number>; mastered: Record<string, true> }

type Item = Pick<Progression | LeadExercise, "id" | "bpm" | "level" | "title">

function nextPending<T extends Item>(list: T[], p: Progress): T | undefined {
  return list.find((e) => !isDone(e, p.bpms, p.mastered))
}

const MINUTES: Record<RoutineMinutes, Partial<Record<RoutineBlock["id"], number>>> = {
  15: { tecnica: 3, ritmo: 7, escalas: 3, notas: 2 },
  30: { tecnica: 5, ritmo: 10, escalas: 6, aplicar: 7, notas: 2 },
  60: { tecnica: 10, ritmo: 15, estilo: 10, escalas: 10, aplicar: 12, notas: 3 },
}

/** Dia do ano a partir de "AAAA-MM-DD": alterna os blocos que mudam dia sim, dia não. */
function dayNumber(day: string) {
  const [y, m, d] = day.split("-").map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86_400_000)
}

export function dailyRoutine(minutes: RoutineMinutes, day: string, progress: Progress): RoutineBlock[] {
  const plan = MINUTES[minutes]
  const odd = dayNumber(day) % 2 === 1
  const [tecnica, escalas] = LEAD_TRACKS
  const track = (id: Parameters<typeof getTrack>[0]) => getTrack(id)!.progressions
  const levelOf = (id: string, e: { level?: number }) => getTrack(id)!.levels[(e.level ?? 1) - 1].stage

  const blocks: RoutineBlock[] = []

  const tc = nextPending(tecnica.exercises, progress) ?? tecnica.exercises[0]
  blocks.push({
    id: "tecnica",
    name: "Aquecimento e técnica",
    minutes: plan.tecnica!,
    hint: "Devagar e relaxado. Suba o BPM só quando sair limpo.",
    href: `/solo/${tc.id}`,
    item: { title: tc.title, stage: tc.stage },
  })

  // mão direita: a escada básica primeiro; depois os estilos e o rock
  const rhythmOrder = ["mao-direita", "levadas", "rock"] as const
  let rhythmTrack: (typeof rhythmOrder)[number] = "mao-direita"
  let rhythm: Progression | undefined
  for (const id of rhythmOrder) {
    rhythm = nextPending(track(id), progress)
    rhythmTrack = id
    if (rhythm) break
  }
  rhythm ??= track("levadas")[0]
  blocks.push({
    id: "ritmo",
    name: "Mão direita",
    minutes: plan.ritmo!,
    hint: "O pé marca o tempo, a mão não para. Use a contagem e o modo foco.",
    href: `/progressoes/${rhythm.id}`,
    item: { title: rhythm.title, stage: levelOf(rhythmTrack, rhythm) },
  })

  if (plan.estilo) {
    const styleId = odd ? "rock" : "levadas"
    const style = nextPending(track(styleId), progress) ?? track(styleId)[0]
    blocks.push({
      id: "estilo",
      name: styleId === "rock" ? "Rock e palm mute" : "Levadas e estilos",
      minutes: plan.estilo,
      hint: "Outro estilo de mão direita, para variar o repertório.",
      href: `/progressoes/${style.id}`,
      item: { title: style.title, stage: levelOf(styleId, style) },
    })
  }

  const es = nextPending(escalas.exercises, progress) ?? escalas.exercises[0]
  blocks.push({
    id: "escalas",
    name: "Escalas",
    minutes: plan.escalas!,
    hint: "Cante as notas e olhe a tônica no braço. Depois mude o tom.",
    href: `/solo/${es.id}`,
    item: { title: es.title, stage: es.stage },
  })

  if (plan.aplicar) {
    const applyId = odd ? "harmonia" : "improviso"
    const apply = nextPending(track(applyId), progress) ?? track(applyId)[0]
    blocks.push({
      id: "aplicar",
      name: applyId === "improviso" ? "Improviso" : "Campo harmônico e tons",
      minutes: plan.aplicar,
      hint:
        applyId === "improviso"
          ? "Siga a regra do nível e invente frases sobre a base."
          : "Fale os graus na troca e toque a mesma progressão em outro tom.",
      href: `/progressoes/${apply.id}`,
      item: { title: apply.title, stage: levelOf(applyId, apply) },
    })
  }

  blocks.push({
    id: "notas",
    name: "Notas do braço",
    minutes: plan.notas!,
    hint: "Um jogo rápido para decorar onde fica cada nota.",
    href: "/solo?aba=notas",
  })

  return blocks
}
