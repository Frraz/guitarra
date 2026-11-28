/**
 * Escalas: da pentatônica menor (desenho 1) aos modos, à menor harmônica e aos
 * arpejos. Cada exercício é móvel: o seletor de Tom do player leva o mesmo
 * desenho para qualquer tonalidade. Os 5 desenhos da pentatônica seguem o
 * sistema CAGED; as escalas de 7 notas usam 3 notas por corda.
 */
import type { Level } from "@/features/progressions/trilhas"
import type { ScaleType } from "@/lib/music/scales"

import { bluesShape, fretSpan, pentatonicShape, positionsInWindow, shapePositions, type Pos } from "./fretboard"
import { groupsUpDown, thirds, upDown } from "./generators"
import { leadFactory, type LeadTrack } from "./model"

const C = 0
const E = 4
const F = 5
const G = 7
const A = 9

const LEVELS: Level[] = [
  {
    level: 1,
    stage: "iniciante",
    title: "Pentatônica menor: desenho 1",
    goal: "O desenho mais usado da guitarra: duas notas por corda, com a tônica na 6ª corda.",
    tips: [
      "A bolinha destacada é a tônica (a nota que dá nome ao tom). Em Lá menor, casa 5.",
      "Indicador na primeira casa do desenho; anelar ou mínimo na segunda.",
      "Mude o Tom no player: o desenho é o mesmo, só muda a casa.",
    ],
    styleOf: ["Rock", "Blues", "Louvor"],
  },
  {
    level: 2,
    stage: "basico",
    title: "Desenhos 2 e 3",
    goal: "Os desenhos vizinhos do 1, e como passar de um para o outro.",
    tips: [
      "O desenho 2 começa onde o 1 termina: a nota mais aguda do 1 na 6ª corda é a mais grave do 2.",
      "Olhe o braço no player: os desenhos se encaixam como peças.",
      "Diga em voz alta onde está a tônica em cada desenho.",
    ],
    styleOf: ["Slash", "Jimmy Page", "Eric Clapton"],
  },
  {
    level: 3,
    stage: "basico",
    title: "Desenhos 4 e 5: o braço inteiro",
    goal: "Completar os 5 desenhos e tocar a pentatônica de ponta a ponta do braço.",
    tips: [
      "Depois do 5 vem o 1 de novo, uma oitava acima (casa 17 em Lá).",
      "Os 5 desenhos cobrem o braço todo em qualquer tom.",
      "Treine um desenho por dia; no fim da semana, ligue todos.",
    ],
    styleOf: ["Stevie Ray Vaughan", "Kirk Hammett", "Mark Knopfler"],
  },
  {
    level: 4,
    stage: "intermediario",
    title: "Blues e pentatônica maior",
    goal: "A blue note (♭5) e a pentatônica maior, que usa os mesmos desenhos com outra tônica.",
    tips: [
      "A blue note é uma nota de passagem: passe por ela, não pare nela.",
      "Pentatônica maior de Dó = pentatônica menor de Lá (relativas). Mesmas notas, outra tônica.",
      "Sobre acorde maior, a maior soa doce; a menor soa rock.",
    ],
    styleOf: ["B.B. King", "Allman Brothers", "Louvor"],
  },
  {
    level: 5,
    stage: "intermediario",
    title: "Escala maior: 3 notas por corda",
    goal: "A escala do dó-ré-mi em desenhos de 3 notas por corda, a base de toda a teoria.",
    tips: [
      "Três notas por corda deixam a palhetada alternada regular: ↓↑↓ ↑↓↑.",
      "Abra a mão: o dedo 1 e o 4 cobrem 4 a 5 casas.",
      "Cante as notas: dó, ré, mi, fá, sol, lá, si, dó.",
    ],
    styleOf: ["Joe Satriani", "Steve Vai", "Louvor"],
  },
  {
    level: 6,
    stage: "avancado",
    title: "Menor natural e sequências",
    goal: "A escala menor completa e as sequências (em 3, em 4, terças) que transformam escala em frase.",
    tips: [
      "Lá menor tem as mesmas notas de Dó maior; só a tônica muda.",
      "Sequência em 3: 1-2-3, 2-3-4, 3-4-5… A mão aprende caminhos, não só a escala.",
      "Acentue a primeira nota de cada grupo.",
    ],
    styleOf: ["Iron Maiden", "Metallica", "Gary Moore"],
  },
  {
    level: 7,
    stage: "avancado",
    title: "Modos",
    goal: "Dórico, mixolídio, frígio e lídio: cada um com sua cor, a partir da nota que muda.",
    tips: [
      "Compare com a escala maior ou menor e ache a nota diferente: ela é a cor do modo.",
      "Dórico: menor com 6ª maior. Mixolídio: maior com 7ª menor. Frígio: menor com 2ª menor. Lídio: maior com 4ª aumentada.",
      "Use as bases da trilha Improviso para ouvir cada modo no contexto.",
    ],
    styleOf: ["Santana", "Pink Floyd", "Dream Theater"],
  },
  {
    level: 8,
    stage: "profissional",
    title: "Menor harmônica e arpejos",
    goal: "O som neoclássico e o arpejo de cada acorde em várias posições do braço.",
    tips: [
      "Menor harmônica: a menor natural com a 7ª maior (G♯ em Lá menor).",
      "Arpejo = as notas do acorde tocadas uma a uma. É o que \"desenha\" a harmonia no solo.",
      "Nos arpejos pelo braço, a mão muda de posição a cada desenho; mantenha o pulso.",
    ],
    styleOf: ["Yngwie Malmsteen", "Randy Rhoads", "Jason Becker"],
  },
]

const lead = leadFactory("escalas", "es", LEVELS)

const pent = (root: number, shape: number) => pentatonicShape("pentatonica-menor", root, shape)
const pentMaj = (root: number, shape: number) => pentatonicShape("pentatonica-maior", root, shape)
const tnps = (type: ScaleType, root: number, shape = 1) => shapePositions(type, root, shape, 3)

/** Arpejos de Lá menor em cada um dos 5 desenhos da pentatônica, subindo. */
function arpeggioAcrossNeck(type: ScaleType, root: number): Pos[] {
  return [1, 2, 3, 4, 5].flatMap((shape) => positionsInWindow(type, root, fretSpan(pent(root, shape))))
}

/** Arpejo de cada acorde do ii–V–I em Dó, todos perto da casa 7. */
function iiVI(): Pos[] {
  const window: [number, number] = [7, 10]
  return [
    ...upDown(positionsInWindow("arpejo-m7", 2, window)).slice(0, 8),
    ...upDown(positionsInWindow("arpejo-7", 7, window)).slice(0, 8),
    ...upDown(positionsInWindow("arpejo-maj7", 0, window)).slice(0, 16),
  ]
}

const EXERCISES = [
  // 1 — pentatônica, desenho 1
  lead(1, 1, "Desenho 1 em colcheias", upDown(pent(A, 1)), 2, [60, 120],
    "Sobe e desce o desenho 1, uma nota por palhetada.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(1, 2, "Desenho 1 em tercinas", upDown(pent(A, 1)), 3, [50, 100],
    "Três notas por tempo: a palhetada muda de lugar a cada tempo.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(1, 3, "Desenho 1 em semicolcheias", upDown(pent(A, 1)), 4, [50, 110],
    "Quatro notas por tempo. Só acelere quando estiver limpo.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(1, 4, "Desenho 1 em Mi (cordas soltas)", upDown(pent(E, 1)), 2, [60, 120],
    "A pentatônica de Mi menor na primeira posição, com cordas soltas.", { root: E, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(1, 5, "Sequência em 3", groupsUpDown(pent(A, 1), 3), 3, [50, 100],
    "1-2-3, 2-3-4, 3-4-5… subindo e descendo.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),

  // 2 — desenhos 2 e 3
  lead(2, 1, "Desenho 2", upDown(pent(A, 2)), 2, [60, 120],
    "O desenho 2, logo acima do 1.", { root: A, scaleLabel: "Pentatônica menor, desenho 2" }),
  lead(2, 2, "Desenho 3", upDown(pent(A, 3)), 2, [60, 120],
    "O desenho 3, com a tônica na 4ª e na 2ª corda.", { root: A, scaleLabel: "Pentatônica menor, desenho 3" }),
  lead(2, 3, "Do 1 para o 2", [...pent(A, 1), ...[...pent(A, 2)].reverse()], 2, [60, 120],
    "Sobe pelo desenho 1 e desce pelo 2.", { root: A, scaleLabel: "Pentatônica menor, desenhos 1 e 2" }),
  lead(2, 4, "Sequência em 4", groupsUpDown(pent(A, 1), 4), 4, [50, 100],
    "Grupos de quatro notas no desenho 1.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),

  // 3 — desenhos 4 e 5, braço inteiro
  lead(3, 1, "Desenho 4", upDown(pent(A, 4)), 2, [60, 120],
    "O desenho 4, na região da casa 10.", { root: A, scaleLabel: "Pentatônica menor, desenho 4" }),
  lead(3, 2, "Desenho 5", upDown(pent(A, 5)), 2, [60, 120],
    "O desenho 5, logo abaixo do desenho 1.", { root: A, scaleLabel: "Pentatônica menor, desenho 5" }),
  lead(3, 3, "Os 5 desenhos", [1, 2, 3, 4, 5].flatMap((s) => (s % 2 ? pent(A, s) : [...pent(A, s)].reverse())), 2, [60, 120],
    "Sobe o 1, desce o 2, sobe o 3… o braço inteiro.", { root: A, scaleLabel: "Pentatônica menor, 5 desenhos" }),
  lead(3, 4, "Terças na pentatônica", thirds(pent(A, 1)), 2, [55, 110],
    "Pulando uma nota: 1-3, 2-4, 3-5…", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),

  // 4 — blues e maior
  lead(4, 1, "Escala blues", upDown(bluesShape(A)), 2, [60, 120],
    "O desenho 1 com a blue note (♭5).", { root: A, scaleLabel: "Escala blues" }),
  lead(4, 2, "Pentatônica maior", upDown(pentMaj(G, 1)), 2, [60, 120],
    "A pentatônica maior de Sol, com a tônica na casa 3.", { root: G, scaleLabel: "Pentatônica maior, desenho 1" }),
  lead(4, 3, "Maior e relativa menor", [...pentMaj(C, 1), ...[...pent(A, 1)].reverse()], 2, [60, 120],
    "Dó maior e Lá menor usam as mesmas notas: o mesmo desenho, outra tônica.", { root: C, scaleLabel: "Pentatônica maior de Dó = menor de Lá" }),
  lead(4, 4, "Blues em 3", groupsUpDown(bluesShape(A), 3), 3, [50, 100],
    "A escala blues em grupos de três.", { root: A, scaleLabel: "Escala blues" }),

  // 5 — escala maior
  lead(5, 1, "Sol maior, 3 notas por corda", upDown(tnps("maior", G)), 2, [60, 120],
    "A escala maior de Sol a partir da casa 3.", { root: G, scaleLabel: "Escala maior, 3 notas por corda" }),
  lead(5, 2, "Sol maior, segundo desenho", upDown(tnps("maior", G, 2)), 2, [60, 120],
    "O desenho seguinte, começando no Lá da 6ª corda.", { root: G, scaleLabel: "Escala maior, desenho 2" }),
  lead(5, 3, "Dó maior em tercinas", upDown(tnps("maior", C)), 3, [50, 100],
    "Três notas por corda em tercinas: uma corda por tempo.", { root: C, scaleLabel: "Escala maior, 3 notas por corda" }),
  lead(5, 4, "Sol maior em semicolcheias", upDown(tnps("maior", G)), 4, [50, 110],
    "A escala maior com quatro notas por tempo.", { root: G, scaleLabel: "Escala maior, 3 notas por corda" }),

  // 6 — menor natural e sequências
  lead(6, 1, "Lá menor natural", upDown(tnps("menor", A)), 2, [60, 120],
    "A escala menor de Lá a partir da casa 5.", { root: A, scaleLabel: "Menor natural, 3 notas por corda" }),
  lead(6, 2, "Menor em 3", groupsUpDown(tnps("menor", A), 3), 3, [50, 100],
    "A menor natural em grupos de três.", { root: A, scaleLabel: "Menor natural" }),
  lead(6, 3, "Menor em 4", groupsUpDown(tnps("menor", A), 4), 4, [50, 110],
    "Grupos de quatro em semicolcheias.", { root: A, scaleLabel: "Menor natural" }),
  lead(6, 4, "Terças na menor", thirds(tnps("menor", A)), 2, [55, 110],
    "Terças: o som de melodia dentro da escala.", { root: A, scaleLabel: "Menor natural" }),

  // 7 — modos
  lead(7, 1, "Lá dórico", upDown(tnps("dorico", A)), 2, [60, 120],
    "Menor com a 6ª maior (F♯).", { root: A, scaleLabel: "Dórico" }),
  lead(7, 2, "Lá mixolídio", upDown(tnps("mixolidio", A)), 2, [60, 120],
    "Maior com a 7ª menor (G).", { root: A, scaleLabel: "Mixolídio" }),
  lead(7, 3, "Mi frígio", upDown(tnps("frigio", E)), 2, [60, 120],
    "Menor com a 2ª menor (F): o som do metal.", { root: E, scaleLabel: "Frígio" }),
  lead(7, 4, "Fá lídio", upDown(tnps("lidio", F)), 2, [60, 120],
    "Maior com a 4ª aumentada (B).", { root: F, scaleLabel: "Lídio" }),

  // 8 — menor harmônica e arpejos
  lead(8, 1, "Lá menor harmônica", upDown(tnps("menor-harmonica", A)), 2, [60, 120],
    "A menor natural com o G♯: o som clássico.", { root: A, scaleLabel: "Menor harmônica" }),
  lead(8, 2, "Mi frígio dominante", upDown(tnps("frigio-dominante", E)), 3, [50, 100],
    "O som árabe e do metal neoclássico, em tercinas.", { root: E, scaleLabel: "Frígio dominante" }),
  lead(8, 3, "Arpejo de Lá menor pelo braço", arpeggioAcrossNeck("arpejo-menor", A), 3, [50, 100],
    "As notas de Am (A, C, E) nos 5 desenhos, subindo o braço.", { root: A, scaleLabel: "Arpejo menor" }),
  lead(8, 4, "Arpejos do ii–V–I", iiVI(), 2, [55, 110],
    "Dm7, G7 e Cmaj7 na mesma região do braço: um arpejo por compasso.", { root: C, scaleLabel: "Arpejos m7, 7 e maj7" }),
]

export const ESCALAS: LeadTrack = {
  id: "escalas",
  name: "Escalas",
  tagline: "Pentatônica nos 5 desenhos, blues, maior, menor, modos e arpejos",
  description:
    "Cada escala aparece na tablatura e no braço, com a tônica destacada. Mude o Tom no player para tocar o mesmo desenho em qualquer tonalidade.",
  levels: LEVELS,
  exercises: EXERCISES,
}
