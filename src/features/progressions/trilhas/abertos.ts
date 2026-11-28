/**
 * Trilha de acordes abertos: os acordes "normais" (maiores, menores, com
 * sétima, suspensos, inversões) que aparecem em quase toda música, do rock ao
 * louvor. Exercícios originais, organizados como nos métodos de violão e
 * guitarra (primeiro os acordes fáceis e as trocas, depois levadas, sétimas,
 * pestana, cores e baixo caminhante).
 */
import { barE, Bm, exerciseFactory, type Level, type Track } from "./types"

const LEVELS: Level[] = [
  {
    level: 1,
    stage: "iniciante",
    title: "Primeiros acordes",
    goal: "Em, Am, E e A: os quatro acordes com o desenho mais parecido entre si. Troque sem olhar para a mão.",
    tips: [
      "Em e E têm o mesmo desenho dos dedos 2 e 3; o E só acrescenta o dedo 1.",
      "Am é o desenho do E, uma corda abaixo. Perceba o movimento em bloco.",
      "Toque as cordas uma a uma depois de montar: todas precisam soar limpas.",
      "Troca de um minuto: conte quantas trocas você faz em 60 segundos e tente bater o próprio recorde.",
    ],
    styleOf: ["Rock", "Pop", "Louvor"],
  },
  {
    level: 2,
    stage: "iniciante",
    title: "D, G, C e Dm",
    goal: "Os acordes que completam o \"kit básico\". Com eles você já toca centenas de músicas.",
    tips: [
      "No D, a 6ª e a 5ª corda não tocam: comece a palhetada na 4ª.",
      "No C, a 6ª corda também fica de fora. Arqueie bem os dedos para a 3ª e a 1ª corda soltas soarem.",
      "Quando dois acordes têm um dedo em comum, deixe esse dedo parado na troca (âncora).",
    ],
    styleOf: ["Rock", "Pop", "Louvor"],
  },
  {
    level: 3,
    stage: "basico",
    title: "Levadas básicas",
    goal: "Os mesmos acordes, agora com palhetada para cima e as levadas mais usadas no violão e na guitarra base.",
    tips: [
      "A mão direita sobe e desce sem parar, como um pêndulo. Nos \"·\" ela passa sem tocar.",
      "Para baixo pega todas as cordas; para cima, só as mais agudas.",
      "No ✕ (abafado), afrouxe a mão esquerda sem tirar os dedos das cordas: sai só um \"tchk\".",
    ],
    styleOf: ["Pop", "Rock", "Louvor"],
  },
  {
    level: 4,
    stage: "basico",
    title: "Sétimas e blues",
    goal: "Acordes com sétima: o som do blues e a \"tensão\" que pede para resolver no próximo acorde.",
    tips: [
      "E7 é o E tirando o dedo 3; A7 é o A tirando o dedo do meio.",
      "O blues tem 12 compassos e sempre a mesma ordem: decore o mapa (I I I I, IV IV I I, V IV I V).",
      "No shuffle, a palhetada para baixo é longa e a para cima é curta.",
    ],
    styleOf: ["Blues", "Rock'n'roll", "AC/DC"],
  },
  {
    level: 5,
    stage: "intermediario",
    title: "Primeira pestana",
    goal: "F e Bm, os acordes que assustam no começo. Primeiro a versão pequena, depois a pestana completa.",
    tips: [
      "Na pestana, o dedo 1 fica deitado logo atrás do traste, não no meio da casa.",
      "Use o peso do braço puxando para trás, não a força do polegar.",
      "Se uma corda falhar, toque uma a uma e ajuste só o dedo que está abafando.",
    ],
    styleOf: ["Rock", "Pop", "Louvor"],
  },
  {
    level: 6,
    stage: "intermediario",
    title: "Cores: sus, add9 e sétima maior",
    goal: "Acordes que \"colorem\" a harmonia sem mudar a música. Muito usados no pop-rock e no louvor.",
    tips: [
      "sus4 e sus2 trocam a terça por outra nota: o som fica suspenso e pede para voltar ao acorde maior.",
      "Alternar D – Dsus4 – D – Dsus2 é só levantar e baixar um dedo, com o acorde montado.",
      "Na sétima maior o som fica suave, quase de bossa: dedilhe e deixe soar.",
    ],
    styleOf: ["Pop-rock", "Louvor", "Baladas"],
  },
  {
    level: 7,
    stage: "intermediario",
    title: "Inversões e baixo caminhante",
    goal: "Acordes com outra nota no baixo (D/F♯, G/B, C/E). O baixo \"caminha\" de nota em nota e liga os acordes.",
    tips: [
      "D/F♯ se lê \"Ré com baixo em Fá sustenido\": o acorde é o mesmo, só a nota mais grave muda.",
      "Palhete com ênfase na nota do baixo para ouvir a linha descendo ou subindo.",
      "Essa é a marca de muitas músicas de louvor: G – D/F♯ – Em – C.",
    ],
    styleOf: ["Louvor", "Pop", "Baladas"],
  },
]

const ex = exerciseFactory("abertos", "ab", LEVELS)

const PROGRESSIONS = [
  // 1 — primeiros acordes
  ex(1, 1, "Em e Am", [["Em"], ["Am"], ["Em"], ["Am"]], "acorde", [50, 90],
    "Trocar entre dois acordes vizinhos, deixando cada um soar inteiro.", { key: "Em" }),
  ex(1, 2, "E e A", [["E"], ["A"], ["E"], ["A"]], "seminimas", [50, 90],
    "Quatro palhetadas por acorde, sem parar na troca.", { key: "E" }),
  ex(1, 3, "Menor com dominante", [["Am"], ["E"], ["Am"], ["E"]], "seminimas", [60, 100],
    "O E puxa de volta para o Am: o som de suspense mais usado na música.", { key: "Am" }),
  ex(1, 4, "Em e A", [["Em"], ["A"], ["Em"], ["A"]], "colcheias", [60, 110],
    "Dois acordes, oito palhetadas por compasso: o balanço do rock latino.", { key: "Em" }),

  // 2 — D, G, C e Dm
  ex(2, 1, "D e A", [["D"], ["A"], ["D"], ["A"]], "seminimas", [60, 100],
    "Começar a palhetada na 4ª corda no D e na 5ª no A.", { key: "D" }),
  ex(2, 2, "Três acordes em Sol", [["G"], ["C"], ["D"], ["G"]], "seminimas", [60, 100],
    "I–IV–V: a base de rock, sertanejo e hinos.", { key: "G" }),
  ex(2, 3, "Ré menor", [["Dm"], ["Am"], ["Dm"], ["E"]], "seminimas", [60, 100],
    "Dm, Am e E: o clima triste do tom menor.", { key: "Am" }),
  ex(2, 4, "Círculo em Dó", [["C"], ["Am"], ["Dm"], ["G"]], "colcheias", [60, 110],
    "A sequência I–vi–ii–V, que aparece em todo estilo.", { key: "C" }),

  // 3 — levadas básicas
  ex(3, 1, "Baixo e cima", [["G"], ["D"], ["Em"], ["C"]], "alternada", [60, 100],
    "Mão direita como pêndulo: para baixo no tempo, para cima no contratempo.", { key: "G" }),
  ex(3, 2, "Balada", [["C"], ["G"], ["Am"], ["Em"]], "balada", [60, 100],
    "A levada de balada com acordes que você já domina.", { key: "C" }),
  ex(3, 3, "Pop-rock", [["G"], ["D"], ["Em"], ["C"]], "pop-rock", [60, 110],
    "A levada mais famosa: baixo, baixo-cima, cima-baixo-cima.", { key: "G" }),
  ex(3, 4, "Pop com abafado", [["Am"], ["G"], ["C"], ["D"]], "pop-chuck", [60, 110],
    "Trocar a palhetada do 2 e do 4 por um abafado percussivo.", { key: "Am" }),

  // 4 — sétimas e blues
  ex(4, 1, "E7 e A7", [["E7"], ["A7"], ["E7"], ["E7"]], "shuffle", [60, 100],
    "Os dois acordes com sétima mais fáceis, com balanço de shuffle.", { key: "E" }),
  ex(4, 2, "Blues em Mi", [["E7"], ["A7"], ["E7"], ["E7"], ["A7"], ["A7"], ["E7"], ["E7"], ["B7"], ["A7"], ["E7"], ["B7"]],
    "shuffle", [60, 110], "Os 12 compassos do blues. Decore o mapa e toque sem olhar.", { key: "E" }),
  ex(4, 3, "Blues em Lá", [["A7"], ["D7"], ["A7"], ["A7"], ["D7"], ["D7"], ["A7"], ["A7"], ["E7"], ["D7"], ["A7"], ["E7"]],
    "shuffle", [60, 110], "O mesmo mapa em outro tom: agora com D7.", { key: "A" }),
  ex(4, 4, "Sétimas que resolvem", [["G"], ["G7"], ["C"], ["D7"]], "balada", [60, 100],
    "Ouvir o G7 \"puxando\" para o C e o D7 voltando para o G.", { key: "G" }),

  // 5 — primeira pestana
  ex(5, 1, "F pequeno", [["C"], ["F"], ["C"], ["F"]], "seminimas", [50, 90],
    "O F com pestana só nas duas cordas agudas.", { key: "C" }),
  ex(5, 2, "C, F e G", [["C"], ["F"], ["G"], ["C"]], "pop-rock", [60, 100],
    "I–IV–V em Dó, agora com F e levada pop-rock.", { key: "C" }),
  ex(5, 3, "Si menor", [["D"], [Bm], ["G"], ["A"]], "balada", [50, 90],
    "Bm com pestana na casa 2, entre acordes abertos.", { key: "D" }),
  ex(5, 4, "Pestana completa", [["Am"], [barE("F")], ["C"], ["G"]], "colcheias", [50, 90],
    "F com a pestana inteira na casa 1. Paciência: é questão de semanas.", { key: "Am" }),

  // 6 — cores
  ex(6, 1, "D suspenso", [["D"], ["Dsus4"], ["D"], ["Dsus2"]], "alternada", [60, 100],
    "Levantar e baixar um dedo com o acorde montado.", { key: "D" }),
  ex(6, 2, "A suspenso", [["A"], ["Asus4"], ["A"], ["Asus2"]], "pop-rock", [60, 110],
    "A mesma ideia no A, com a levada pop-rock.", { key: "A" }),
  ex(6, 3, "Cadd9 e Em7", [["G"], ["Cadd9"], ["Em7"], ["Dsus4"]], "pop-rock", [60, 110],
    "Dedos 3 e 4 parados nas cordas 2 e 1 em todos os acordes: o som \"aberto\" do pop-rock.", { key: "G" }),
  ex(6, 4, "Sétima maior", [["Cmaj7"], ["Fmaj7"], ["Cmaj7"], ["Fmaj7"]], "dedilhado-44", [50, 90],
    "Dedilhar devagar e deixar o som suave dos acordes com sétima maior.", { key: "C" }),

  // 7 — inversões
  ex(7, 1, "G – D/F♯ – Em – C", [["G"], ["D/F#"], ["Em"], ["C"]], "balada", [60, 100],
    "O baixo desce Sol, Fá♯, Mi: a progressão mais usada no louvor.", { key: "G" }),
  ex(7, 2, "Descida em Dó", [["C"], ["G/B"], ["Am"], ["Am/G"], ["F"], ["C/E"], ["Dm"], ["G"]], "pop-rock", [60, 100],
    "Baixo descendo nota a nota por oito compassos: Dó, Si, Lá, Sol, Fá, Mi, Ré, Sol.", { key: "C" }),
  ex(7, 3, "Descida em Ré", [["D"], ["A/C#"], [Bm], ["G"]], "balada", [60, 100],
    "Ré, Dó♯, Si, Sol no baixo, com o Bm de pestana.", { key: "D" }),
  ex(7, 4, "Subindo com o baixo", [["C"], ["C/E"], ["F"], ["G"]], "pop-rock", [60, 110],
    "O baixo sobe Dó, Mi, Fá, Sol: muito usado para levar ao refrão.", { key: "C" }),
]

export const ABERTOS: Track = {
  id: "abertos",
  section: "progressoes",
  name: "Acordes abertos",
  tagline: "Maiores, menores, sétimas, pestana e inversões",
  description:
    "Os acordes que aparecem em quase toda música, do rock ao louvor: dos quatro primeiros acordes até a pestana, os acordes suspensos e o baixo caminhante.",
  levels: LEVELS,
  progressions: PROGRESSIONS,
}
