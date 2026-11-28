/**
 * Escalas e arpejos: intervalos em semitons a partir da tônica.
 * Funções puras, usadas pelo braço (fretboard), pelos exercícios de solo e pelo improviso.
 */

export type ScaleType =
  | "pentatonica-menor"
  | "pentatonica-maior"
  | "blues"
  | "maior"
  | "menor"
  | "dorico"
  | "frigio"
  | "lidio"
  | "mixolidio"
  | "locrio"
  | "menor-harmonica"
  | "frigio-dominante"
  | "menor-melodica"
  | "arpejo-maior"
  | "arpejo-menor"
  | "arpejo-7"
  | "arpejo-m7"
  | "arpejo-maj7"

export type ScaleInfo = {
  name: string
  intervals: number[]
  /** frase curta: quando usar */
  use: string
  /** tônica soa como acorde menor? (para o nome do tom) */
  minor: boolean
}

export const SCALES: Record<ScaleType, ScaleInfo> = {
  "pentatonica-menor": {
    name: "Pentatônica menor",
    intervals: [0, 3, 5, 7, 10],
    use: "A escala nº 1 do rock, do blues e do louvor. Cinco notas, sem nota errada sobre o tom menor.",
    minor: true,
  },
  "pentatonica-maior": {
    name: "Pentatônica maior",
    intervals: [0, 2, 4, 7, 9],
    use: "Som alegre e aberto: country, pop, louvor e o lado doce do blues.",
    minor: false,
  },
  blues: {
    name: "Escala blues",
    intervals: [0, 3, 5, 6, 7, 10],
    use: "A pentatônica menor com a blue note (♭5): o tempero do blues e do hard rock.",
    minor: true,
  },
  maior: { name: "Escala maior", intervals: [0, 2, 4, 5, 7, 9, 11], use: "A base de toda a harmonia: dó-ré-mi.", minor: false },
  menor: {
    name: "Menor natural",
    intervals: [0, 2, 3, 5, 7, 8, 10],
    use: "O som triste e épico de baladas, metal e muitos louvores em tom menor.",
    minor: true,
  },
  dorico: {
    name: "Dórico",
    intervals: [0, 2, 3, 5, 7, 9, 10],
    use: "Menor com a 6ª maior: funk, rock latino e jams sobre Am7–D7.",
    minor: true,
  },
  frigio: {
    name: "Frígio",
    intervals: [0, 1, 3, 5, 7, 8, 10],
    use: "Menor com a 2ª menor: o som sombrio e espanhol do metal.",
    minor: true,
  },
  lidio: {
    name: "Lídio",
    intervals: [0, 2, 4, 6, 7, 9, 11],
    use: "Maior com a 4ª aumentada: som de sonho, de trilha de filme.",
    minor: false,
  },
  mixolidio: {
    name: "Mixolídio",
    intervals: [0, 2, 4, 5, 7, 9, 10],
    use: "Maior com a 7ª menor: rock clássico, blues e acordes com sétima.",
    minor: false,
  },
  locrio: { name: "Lócrio", intervals: [0, 1, 3, 5, 6, 8, 10], use: "O modo mais instável: tensão pura.", minor: true },
  "menor-harmonica": {
    name: "Menor harmônica",
    intervals: [0, 2, 3, 5, 7, 8, 11],
    use: "Menor com a 7ª maior: o som clássico e neoclássico, perfeito sobre o V7 do tom menor.",
    minor: true,
  },
  "frigio-dominante": {
    name: "Frígio dominante",
    intervals: [0, 1, 4, 5, 7, 8, 10],
    use: "O 5º modo da menor harmônica: metal, som árabe e flamenco.",
    minor: false,
  },
  "menor-melodica": {
    name: "Menor melódica",
    intervals: [0, 2, 3, 5, 7, 9, 11],
    use: "Menor com 6ª e 7ª maiores: jazz e fusion.",
    minor: true,
  },
  "arpejo-maior": { name: "Arpejo maior", intervals: [0, 4, 7], use: "As três notas do acorde maior.", minor: false },
  "arpejo-menor": { name: "Arpejo menor", intervals: [0, 3, 7], use: "As três notas do acorde menor.", minor: true },
  "arpejo-7": { name: "Arpejo com sétima", intervals: [0, 4, 7, 10], use: "As quatro notas do acorde com sétima (X7).", minor: false },
  "arpejo-m7": { name: "Arpejo menor com sétima", intervals: [0, 3, 7, 10], use: "As quatro notas do acorde m7.", minor: true },
  "arpejo-maj7": { name: "Arpejo com sétima maior", intervals: [0, 4, 7, 11], use: "As quatro notas do acorde maj7.", minor: false },
}

export const mod12 = (n: number) => ((n % 12) + 12) % 12

/** Classes de nota da escala a partir da tônica `root` (0 = C). */
export function scalePitchClasses(type: ScaleType, root: number): number[] {
  return SCALES[type].intervals.map((i) => mod12(root + i))
}

/** A nota pertence à escala? */
export function inScale(pc: number, type: ScaleType, root: number): boolean {
  return scalePitchClasses(type, root).includes(mod12(pc))
}

/** Nome do grau da nota dentro da escala ("1", "♭3", "5"…), para mostrar no braço. */
const INTERVAL_LABEL = ["1", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"]
export function intervalLabel(pc: number, root: number): string {
  return INTERVAL_LABEL[mod12(pc - root)]
}
