/**
 * Trilha de improviso: bases originais que o app toca em loop, com a escala
 * sugerida desenhada no braço e as notas do acorde atual acesas.
 * Cada nível traz uma regra simples, que limita para libertar.
 */
import { A5, barA, Bm, D5, E5, exerciseFactory, Fsm, r6, type Level, type Track } from "./types"

const LEVELS: Level[] = [
  {
    level: 1,
    stage: "basico",
    title: "Só três notas",
    goal: "Improvisar usando só três notas da pentatônica. Menos notas, mais música.",
    tips: [
      "Escolha três notas vizinhas do desenho (por exemplo, na 2ª e na 3ª corda) e invente com elas.",
      "Varie o ritmo: notas longas, curtas, pausas. O ritmo importa mais que as notas.",
      "Respire: deixe espaços entre as frases, como numa conversa.",
    ],
    styleOf: ["Blues", "Rock", "Louvor"],
  },
  {
    level: 2,
    stage: "basico",
    title: "Pergunta e resposta",
    goal: "Frases de dois compassos: uma \"pergunta\" e depois uma \"resposta\" parecida, com outro final.",
    tips: [
      "Toque uma frase curta e repita quase igual, mudando só a última nota.",
      "Pergunta termina \"no ar\"; resposta termina na tônica (a bolinha destacada).",
      "Deixe um compasso inteiro em silêncio de vez em quando.",
    ],
    styleOf: ["Blues", "B.B. King", "Rock clássico"],
  },
  {
    level: 3,
    stage: "intermediario",
    title: "Mire na nota do acorde",
    goal: "Terminar as frases numa nota do acorde que está tocando (as notas acesas no braço).",
    tips: [
      "As notas que acendem a cada troca são as do acorde atual: são os lugares seguros para pousar.",
      "Antecipe: um tempo antes da troca, vá para uma nota do próximo acorde.",
      "No blues de 12 compassos, ouça a mudança para o IV (compasso 5) e para o V (compasso 9).",
    ],
    styleOf: ["Blues", "Eric Clapton", "Slash"],
  },
  {
    level: 4,
    stage: "intermediario",
    title: "Bend e vibrato",
    goal: "Fazer a nota cantar: bend afinado até a nota de cima e vibrato regular.",
    tips: [
      "Antes do bend, toque a nota-alvo (duas casas acima) para saber onde chegar.",
      "Use três dedos para empurrar a corda, não só um.",
      "Vibrato é um bend pequeno e repetido, no ritmo da música.",
    ],
    styleOf: ["David Gilmour", "Gary Moore", "Zakk Wylde"],
  },
  {
    level: 5,
    stage: "intermediario",
    title: "Trocar de desenho",
    goal: "Sair do desenho 1 da pentatônica e ligar dois desenhos no meio da frase.",
    tips: [
      "Comece no desenho 1 e deslize para o desenho 2 subindo pela 3ª ou pela 2ª corda.",
      "Pense em notas-alvo: a tônica aparece em vários lugares do braço.",
      "Cada tom tem os mesmos 5 desenhos, só mudam de casa.",
    ],
    styleOf: ["Slash", "Kirk Hammett", "Mark Knopfler"],
  },
  {
    level: 6,
    stage: "avancado",
    title: "Pentatônica maior × menor",
    goal: "Ouvir a diferença: a maior sobre os acordes maiores e a menor (blues) para dar peso.",
    tips: [
      "A pentatônica maior de Lá usa o mesmo desenho da menor de F♯ (três casas abaixo).",
      "No blues, misture: comece na maior (doce) e termine na menor (sujo).",
      "Ouça a 3ª maior (C♯ em Lá) contra a 3ª menor (C).",
    ],
    styleOf: ["Country", "Allman Brothers", "Louvor"],
  },
  {
    level: 7,
    stage: "avancado",
    title: "Modos",
    goal: "Cada base pede um modo: dórico no funk, mixolídio no rock e frígio no metal.",
    tips: [
      "Dórico = menor com a 6ª maior. Mixolídio = maior com a 7ª menor. Frígio = menor com a 2ª menor.",
      "Destaque a nota que faz o modo: o F♯ no Lá dórico, o G no Lá mixolídio, o F no Mi frígio.",
      "Comece pela pentatônica e acrescente só a nota característica.",
    ],
    styleOf: ["Santana", "Metallica", "Funk"],
  },
  {
    level: 8,
    stage: "profissional",
    title: "Arpejos nas trocas",
    goal: "Tocar as notas de cada acorde no momento exato da troca: o improviso que \"desenha\" a harmonia.",
    tips: [
      "Comece tocando só as notas acesas (o arpejo do acorde) em semínimas.",
      "Depois ligue os arpejos com notas da escala entre eles.",
      "Sobre o V7 do menor, use a menor harmônica: a 7ª maior (G♯ em Lá menor) dá o som clássico.",
    ],
    styleOf: ["Yngwie Malmsteen", "Pat Metheny", "Guthrie Govan"],
  },
]

const ex = exerciseFactory("improviso", "im", LEVELS)

const pentMenor = (root: number) => ({ type: "pentatonica-menor" as const, root })
const pentMaior = (root: number) => ({ type: "pentatonica-maior" as const, root })
const blues = (root: number) => ({ type: "blues" as const, root })

// classes de nota
const C = 0
const D = 2
const E = 4
const Fs = 6
const G = 7
const A = 9
const B = 11

const F = "F"
const Bb = barA("Bb")
const F5 = r6("F")
const G5 = r6("G")
const BLUES_A = [["A7"], ["A7"], ["A7"], ["A7"], ["D7"], ["D7"], ["A7"], ["A7"], ["E7"], ["D7"], ["A7"], ["E7"]]

const PROGRESSIONS = [
  // 1 — três notas
  ex(1, 1, "Rock menor em Lá", [["Am"], ["G"], [F], ["G"]], "pop-rock", [70, 100],
    "Três notas da pentatônica de Lá menor. Invente ritmos diferentes com elas.", { key: "Am", scale: pentMenor(A) }),
  ex(1, 2, "Balada em Mi menor", [["Em"], ["C"], ["G"], ["D"]], "balada", [65, 95],
    "Três notas, notas longas e muito espaço.", { key: "Em", scale: pentMenor(E) }),
  ex(1, 3, "Blues simples em Lá", [["A7"], ["D7"], ["A7"], ["E7"]], "shuffle", [70, 100],
    "Três notas no balanço do shuffle.", { key: "A", scale: pentMenor(A) }),

  // 2 — pergunta e resposta
  ex(2, 1, "Pergunta e resposta em Lá menor", [["Am"], [F], ["C"], ["G"]], "pop-rock", [70, 100],
    "Dois compassos de pergunta, dois de resposta.", { key: "Am", scale: pentMenor(A) }),
  ex(2, 2, "Pergunta e resposta em Mi menor", [["Em"], ["D"], ["C"], ["D"]], "colcheias-acento", [70, 105],
    "Frases curtas com drive.", { key: "Em", scale: pentMenor(E), tone: "drive" }),
  ex(2, 3, "Pergunta e resposta em Ré menor", [["Dm"], ["C"], [Bb], ["C"]], "balada", [65, 100],
    "A resposta termina na tônica (Ré).", { key: "Dm", scale: pentMenor(D) }),

  // 3 — notas do acorde
  ex(3, 1, "Blues de 12 compassos em Lá", BLUES_A, "shuffle", [70, 110],
    "Mire nas notas acesas a cada troca: I, IV e V do blues.", { key: "A", scale: blues(A) }),
  ex(3, 2, "Balada em Sol", [["G"], ["D"], ["Em"], ["C"]], "pop-rock", [65, 100],
    "Pentatônica maior de Sol, pousando nas notas de cada acorde.", { key: "G", scale: pentMaior(G) }),
  ex(3, 3, "Rock em Mi", [[E5], [D5], [A5], [E5]], "rock-24", [80, 120],
    "Riff com drive; termine as frases na nota do power chord.", { key: "Em", scale: pentMenor(E), tone: "drive" }),

  // 4 — bend e vibrato
  ex(4, 1, "Blues lento em Mi", [["E7"], ["A7"], ["E7"], ["B7"]], "balada-68", [40, 60],
    "Notas longas, bends afinados e vibrato.", { key: "E", scale: blues(E) }),
  ex(4, 2, "Rock pesado em Lá menor", [["Am"], [F], ["G"], ["Am"]], "colcheias-pm", [80, 120],
    "Bends com drive: a nota tem que chegar afinada.", { key: "Am", scale: blues(A), tone: "drive" }),
  ex(4, 3, "Louvor em Ré", [["D"], ["A"], [Bm], ["G"]], "pop-rock", [65, 100],
    "Pentatônica maior de Ré, com vibrato nas notas longas.", { key: "D", scale: pentMaior(D) }),

  // 5 — trocar de desenho
  ex(5, 1, "Lá menor pelo braço", [["Am"], ["Dm"], ["Em"], ["Am"]], "balada", [70, 105],
    "Ligue o desenho 1 (casa 5) ao desenho 2 (casa 8).", { key: "Am", scale: pentMenor(A) }),
  ex(5, 2, "Fá♯ menor", [[Fsm], ["D"], ["A"], ["E"]], "pop-rock", [70, 105],
    "A pentatônica de F♯ menor, começando na casa 2.", { key: "F#m", scale: pentMenor(Fs) }),
  ex(5, 3, "Si menor", [[Bm], ["G"], ["D"], ["A"]], "pop-rock", [70, 110],
    "Si menor: desenho 1 na casa 7, desenho 5 na casa 4.", { key: "Bm", scale: pentMenor(B) }),

  // 6 — maior × menor
  ex(6, 1, "Country em Lá", [["A"], ["D"], ["E"], ["A"]], "folk-16", [60, 95],
    "Pentatônica maior de Lá: o som doce do country.", { key: "A", scale: pentMaior(A) }),
  ex(6, 2, "Blues em Sol", [["G7"], ["C7"], ["G7"], ["D7"]], "shuffle", [70, 105],
    "Misture: comece na maior e termine na blues.", { key: "G", scale: blues(G) }),
  ex(6, 3, "Balada em Dó", [["C"], ["G"], ["Am"], [F]], "balada", [60, 95],
    "Pentatônica maior de Dó sobre o I–V–vi–IV.", { key: "C", scale: pentMaior(C) }),

  // 7 — modos
  ex(7, 1, "Funk dórico", [["Am7"], ["D7"], ["Am7"], ["D7"]], "funk-16", [70, 100],
    "Lá dórico: destaque o F♯.", { key: "Am", scale: { type: "dorico", root: A } }),
  ex(7, 2, "Rock mixolídio", [["A"], ["G"], ["D"], ["A"]], "pop-rock", [80, 120],
    "Lá mixolídio: destaque o G.", { key: "A", scale: { type: "mixolidio", root: A }, tone: "drive" }),
  ex(7, 3, "Metal frígio", [[E5], [F5], [E5], [G5]], "colcheias-pm", [90, 140],
    "Mi frígio: o F (meio tom acima da tônica) é o som sombrio.", { key: "Em", scale: { type: "frigio", root: E }, tone: "drive" }),

  // 8 — arpejos
  ex(8, 1, "ii–V–I em Dó", [["Dm7"], ["G7"], ["Cmaj7"], ["Cmaj7"]], "balada", [60, 100],
    "Arpejo de cada acorde no tempo 1 da troca.", { key: "C", scale: { type: "maior", root: C } }),
  ex(8, 2, "Menor harmônica em Lá", [["Am"], ["Dm"], ["E7"], ["Am"]], "balada", [60, 100],
    "Sobre o E7, o G♯ da menor harmônica.", { key: "Am", scale: { type: "menor-harmonica", root: A } }),
  ex(8, 3, "Neoclássico em Mi menor", [["Em"], ["Am"], ["B7"], ["Em"]], "colcheias-acento", [70, 120],
    "Mi menor harmônica com drive: arpejos e o D♯ sobre o B7.",
    { key: "Em", scale: { type: "menor-harmonica", root: E }, tone: "drive" }),
]

export const IMPROVISO: Track = {
  id: "improviso",
  section: "solo",
  name: "Improviso",
  tagline: "Bases para solar, com a escala no braço e as notas do acorde acesas",
  description:
    "O app toca a base em loop. A escala sugerida aparece no braço, e as notas do acorde atual acendem a cada troca. Siga a regra do nível e invente.",
  levels: LEVELS,
  progressions: PROGRESSIONS,
}
