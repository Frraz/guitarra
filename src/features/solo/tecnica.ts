/**
 * Técnica e velocidade: dos dedos independentes à "fritação".
 *
 * Caminho baseado nos métodos de técnica mais usados: cromático e aranha
 * (independência e sincronia das mãos), palhetada alternada numa corda, troca
 * de corda (o gargalo da velocidade, segundo Troy Grady), rajadas curtas e
 * relaxadas (speed bursts), ligados, bends afinados e, por fim, sequências
 * pentatônicas rápidas. Exercícios originais.
 */
import type { Level } from "@/features/progressions/trilhas"

import { bluesShape, pentatonicShape } from "./fretboard"
import { bursts, chromatic, fill, groups, groupsUpDown, n, r, spider, upDown } from "./generators"
import { leadFactory, type LeadTrack } from "./model"

const A = 9
const E = 4

const LEVELS: Level[] = [
  {
    level: 1,
    stage: "iniciante",
    title: "Dedos independentes",
    goal: "Um dedo por casa (1-2-3-4), palhetada alternada e as duas mãos juntas.",
    tips: [
      "Um dedo por casa: indicador na 1ª, médio na 2ª, anelar na 3ª, mínimo na 4ª.",
      "Deixe os dedos perto das cordas, sem levantar alto. Economia de movimento é velocidade.",
      "Palhetada alternada sempre: ↓ ↑ ↓ ↑, mesmo trocando de corda.",
    ],
    styleOf: ["Aquecimento", "Paul Gilbert", "Steve Vai"],
  },
  {
    level: 2,
    stage: "basico",
    title: "Aranha",
    goal: "Os dedos mudam de corda em ordens diferentes: força e independência para o anelar e o mínimo.",
    tips: [
      "Mantenha os dedos que não estão tocando em cima das casas, prontos.",
      "Devagar e limpo. Se uma nota falhar, abaixe o BPM.",
      "Pare se doer. Cinco minutos por dia vencem uma hora por semana.",
    ],
    styleOf: ["Aquecimento", "John Petrucci"],
  },
  {
    level: 3,
    stage: "basico",
    title: "Uma corda só",
    goal: "Palhetada alternada sem troca de corda: colcheias, tercinas e semicolcheias.",
    tips: [
      "Movimento pequeno, só do pulso. A palheta mal sai da corda.",
      "Segure a palheta com pouca ponta para fora.",
      "Nas tercinas, a palhetada para baixo cai uma vez no tempo e na outra no contratempo. Conte \"1-2-3\".",
    ],
    styleOf: ["Tremolo picking", "Dick Dale", "Metal"],
  },
  {
    level: 4,
    stage: "intermediario",
    title: "Troca de corda",
    goal: "O ponto que mais trava a velocidade: palhetar trocando de corda sem enroscar.",
    tips: [
      "Palhetada \"de fora\": a palheta passa por fora das duas cordas. \"De dentro\": fica entre elas.",
      "Os dois tipos aparecem nos exercícios. Note qual é mais fácil para você.",
      "Abafe as cordas que não toca com a mão direita (palma) e com a esquerda (pontas livres).",
    ],
    styleOf: ["Troy Grady", "Eric Johnson", "Yngwie Malmsteen"],
  },
  {
    level: 5,
    stage: "intermediario",
    title: "Rajadas",
    goal: "Tocar poucas notas bem rápido e parar: a velocidade vem antes da resistência.",
    tips: [
      "A rajada é curta e relaxada; a pausa serve para soltar a mão.",
      "Ouça se as notas da rajada saem iguais. Se embolar, diminua o BPM.",
      "Depois de dominar a rajada, ela vira frase inteira sem pausa.",
    ],
    styleOf: ["Shred", "Paul Gilbert", "Zakk Wylde"],
  },
  {
    level: 6,
    stage: "intermediario",
    title: "Ligados e slides",
    goal: "Hammer-on (h), pull-off (p) e slide (/): notas sem palhetar, para frases fluidas.",
    tips: [
      "Hammer-on: o dedo cai como um martelo, na ponta, bem perto do traste.",
      "Pull-off: puxe a corda um pouco para baixo ao soltar, como se palhetasse com o dedo.",
      "As notas ligadas devem soar tão alto quanto as palhetadas.",
    ],
    styleOf: ["Joe Satriani", "Slash", "Blues"],
  },
  {
    level: 7,
    stage: "avancado",
    title: "Bend e vibrato",
    goal: "Bends afinados (a nota tem que chegar no lugar certo) e vibrato regular no tempo.",
    tips: [
      "Primeiro toque a nota-alvo; depois faça o bend até ela soar igual.",
      "Empurre com três dedos juntos e gire o pulso, como quem abre uma maçaneta.",
      "Vibrato no tempo: suba e desça a nota no ritmo da subdivisão.",
    ],
    styleOf: ["David Gilmour", "B.B. King", "Zakk Wylde"],
  },
  {
    level: 8,
    stage: "profissional",
    title: "Fritação",
    goal: "As sequências pentatônicas rápidas do rock: sextinas, grupos de 4 e sweep curto.",
    tips: [
      "Só suba o BPM quando a versão lenta estiver perfeita e relaxada.",
      "Acentue a primeira nota de cada grupo: o ouvido \"trava\" no grupo e a mão acompanha.",
      "Volte às rajadas quando travar: dois grupos rápidos, pausa, repete.",
    ],
    styleOf: ["Slash", "Zakk Wylde", "Kirk Hammett"],
  },
]

const lead = leadFactory("tecnica", "tc", LEVELS)

const amBox = pentatonicShape("pentatonica-menor", A, 1)
const amBox2 = pentatonicShape("pentatonica-menor", A, 2)

const EXERCISES = [
  // 1 — dedos independentes
  lead(1, 1, "1-2-3-4 numa corda", fill([n(1, 5), n(1, 6), n(1, 7), n(1, 8), n(1, 8), n(1, 7), n(1, 6), n(1, 5)], 16), 2, [60, 120],
    "Os quatro dedos na 1ª corda, subindo e descendo. Palhetada alternada."),
  lead(1, 2, "1-2-3-4 em todas as cordas", chromatic(5), 2, [60, 120],
    "Da 6ª à 1ª corda e de volta, um dedo por casa."),
  lead(1, 3, "Cromático em semicolcheias", chromatic(5), 4, [50, 100],
    "O mesmo cromático com quatro notas por tempo: uma corda por tempo."),
  lead(1, 4, "Escada cromática", chromatic(1, [1, 2, 3, 4], { climb: 1 }), 4, [50, 100],
    "A cada corda a mão sobe uma casa: a mão aprende a andar pelo braço."),

  // 2 — aranha
  lead(2, 1, "Aranha 1-3-2-4", spider(5, [1, 3, 2, 4]), 2, [55, 110],
    "Dedo 1 numa corda, 3 na de cima, 2 na de baixo, 4 na de cima."),
  lead(2, 2, "Aranha 1-4-2-3", spider(5, [1, 4, 2, 3]), 2, [55, 110],
    "A abertura entre o 1 e o 4 trabalha o alcance do mínimo."),
  lead(2, 3, "Aranha 4-2-3-1", spider(5, [4, 2, 3, 1]), 2, [55, 110],
    "Começando pelo mínimo: o dedo mais fraco puxa o exercício."),
  lead(2, 4, "Aranha em semicolcheias", spider(7, [1, 3, 2, 4]), 4, [50, 100],
    "A aranha 1-3-2-4 com quatro notas por tempo."),

  // 3 — uma corda
  lead(3, 1, "Tremolo em colcheias", fill([n(1, 5)], 16), 2, [70, 140],
    "Uma nota só, palhetada alternada, volume igual.", { root: A }),
  lead(3, 2, "Pentatônica numa corda", upDown([n(1, 5), n(1, 8), n(1, 10), n(1, 12), n(1, 15), n(1, 17)]), 2, [60, 120],
    "As notas da pentatônica de Lá menor subindo a 1ª corda.", { root: A }),
  lead(3, 3, "Tercinas numa corda", upDown([n(2, 5), n(2, 8), n(2, 10), n(2, 13), n(2, 15), n(2, 17)]), 3, [50, 100],
    "Três notas por tempo: a direção da palhetada muda a cada tempo.", { root: A }),
  lead(3, 4, "Semicolcheias numa corda", fill([n(1, 5), n(1, 5), n(1, 8), n(1, 8), n(1, 10), n(1, 10), n(1, 8), n(1, 8)], 32), 4, [50, 110],
    "Duas palhetadas em cada nota, quatro notas por tempo.", { root: A }),

  // 4 — troca de corda
  lead(4, 1, "Duas cordas, palhetada de fora", fill([n(3, 7), n(2, 5)], 32), 4, [50, 110],
    "3ª corda para baixo, 2ª para cima: a palheta passa por fora das cordas.", { root: A }),
  lead(4, 2, "Duas cordas, palhetada de dentro", fill([n(2, 5), n(3, 7)], 32), 4, [50, 110],
    "2ª corda para baixo, 3ª para cima: a palheta fica entre as cordas.", { root: A }),
  lead(4, 3, "Pentatônica em semicolcheias", upDown(amBox), 4, [50, 110],
    "O desenho 1 subindo e descendo, duas notas por corda.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(4, 4, "Rolando três cordas", fill([n(3, 7), n(2, 5), n(1, 5), n(2, 5)], 32), 4, [50, 110],
    "Três cordas em sequência, ida e volta, sem enroscar.", { root: A }),

  // 5 — rajadas
  lead(5, 1, "Rajada de 4", bursts(amBox, 4, 8, 8), 4, [60, 130],
    "Quatro notas rápidas e pausa. Mão solta na pausa.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(5, 2, "Rajada de 6", bursts(amBox, 6, 12, 8), 6, [50, 110],
    "Seis notas num tempo (sextina) e um tempo de pausa.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(5, 3, "Rajada de 8", bursts(amBox, 8, 16, 4), 4, [55, 120],
    "Oito notas (dois tempos) e dois tempos de pausa.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(5, 4, "Rajadas encadeadas", bursts(upDown(amBox), 12, 16, 4), 4, [55, 120],
    "Três tempos de notas e um de pausa: quase uma frase inteira.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),

  // 6 — ligados e slides
  lead(6, 1, "Hammer-ons na pentatônica", amBox.map((p, i) => (i % 2 === 1 ? { ...p, tech: "h" as const } : p)), 2, [55, 110],
    "Palhete a primeira nota de cada corda e martele a segunda.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(6, 2, "Pull-offs descendo", [...amBox].reverse().map((p, i) => (i % 2 === 1 ? { ...p, tech: "p" as const } : p)), 2, [55, 110],
    "Palhete a nota de cima e puxe para a de baixo.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(6, 3, "Trinado", fill([n(3, 5), n(3, 7, "h"), n(3, 5, "p"), n(3, 7, "h")], 32), 4, [50, 110],
    "Uma palhetada e o resto só de ligados, no tempo.", { root: A }),
  lead(6, 4, "Slides", [n(3, 5), n(3, 7, "/"), n(2, 5), n(2, 8, "/"), n(1, 5), n(1, 8, "/"), n(1, 10, "/"), r,
    n(1, 8), n(1, 5, "/"), n(2, 8), n(2, 5, "/"), n(3, 7), n(3, 5, "/"), r, r], 2, [55, 105],
    "Deslize mantendo a pressão: a segunda nota não é palhetada.", { root: A }),

  // 7 — bend e vibrato
  lead(7, 1, "Nota-alvo e bend na 3ª corda", [n(3, 9), r, n(3, 7, "b"), r, n(3, 9), r, n(3, 7, "b"), r], 1, [50, 90],
    "Toque o Mi (casa 9) e depois chegue nele com bend a partir da casa 7.", { root: A }),
  lead(7, 2, "Bend na 2ª corda", [n(2, 10), r, n(2, 8, "b"), r, n(2, 10), r, n(2, 8, "b"), n(1, 5, "~")], 1, [50, 90],
    "Alvo na casa 10, bend da casa 8. Termine com vibrato na tônica.", { root: A }),
  lead(7, 3, "Vibrato no tempo", [n(2, 10, "~"), r, r, r, n(1, 8, "~"), r, r, r, n(1, 5, "~"), r, r, r, n(3, 7, "~"), r, r, r], 2, [50, 90],
    "Notas longas com vibrato em colcheias: sobe e desce no ritmo.", { root: A }),
  lead(7, 4, "Frase com bend", [n(1, 8), n(1, 5), n(2, 8), n(2, 5), n(3, 7, "b"), r, n(3, 5), n(4, 7, "~")], 2, [55, 100],
    "Uma frase clássica: desce pela pentatônica, bend e vibrato no fim.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),

  // 8 — fritação
  lead(8, 1, "Sextinas descendo", groups([...amBox].reverse(), 6, 2), 6, [50, 110],
    "Grupos de 6 notas descendo, cada grupo começando uma corda abaixo.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(8, 2, "Grupos de 4", groupsUpDown(amBox, 4), 4, [60, 130],
    "Sequência de 4 notas subindo e descendo o desenho 1.", { root: A, scaleLabel: "Pentatônica menor, desenho 1" }),
  lead(8, 3, "Sweep de três cordas", fill([n(3, 9), n(2, 10), n(1, 8), n(1, 12, "h"), n(1, 8, "p"), n(2, 10)], 24), 3, [50, 100],
    "Arpejo de Lá menor varrendo as cordas: um movimento só da palheta para baixo e outro para cima.", { root: A }),
  lead(8, 4, "Fritação completa", [...groups([...amBox].reverse(), 6, 2), ...groups(amBox2, 4)], 6, [50, 110],
    "Sextinas descendo o desenho 1 e grupos de 4 subindo o desenho 2.", { root: A, scaleLabel: "Pentatônica menor, desenhos 1 e 2" }),
  lead(8, 5, "Blues rápido em Mi", groups([...bluesShape(E)].reverse(), 6, 2), 6, [50, 110],
    "Sextinas na escala blues de Mi, na primeira posição.", { root: E, scaleLabel: "Escala blues" }),
]

export const TECNICA: LeadTrack = {
  id: "tecnica",
  name: "Técnica e velocidade",
  tagline: "Dedos, palhetada, ligados, bends e fritação",
  description:
    "O treino de mãos de todo guitarrista de solo. Faça 5 a 10 minutos por dia, sempre devagar primeiro. A velocidade é limpeza repetida.",
  levels: LEVELS,
  exercises: EXERCISES,
}
