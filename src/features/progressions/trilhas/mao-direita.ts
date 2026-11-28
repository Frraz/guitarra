/**
 * Trilha "Mão direita do zero": a escada que faltava entre o primeiro ↓ e as
 * levadas de verdade. Cada exercício muda uma coisa só.
 *
 * A ordem segue o caminho usado nos métodos mais conhecidos (como o de Justin
 * Sandercoe): colcheias só para baixo → acento no 2 e no 4 → mão em pêndulo →
 * as subidas entrando uma a uma → a "batida que falta" → abafado →
 * semicolcheias devagar → síncope. Acordes fáceis, BPM baixo. Exercícios originais.
 */
import { A5, Bm, E5, exerciseFactory, type Level, type Track } from "./types"

const LEVELS: Level[] = [
  {
    level: 1,
    stage: "iniciante",
    title: "Pulso",
    goal: "Palhetar exatamente no clique, sem correr nem atrasar, e trocar de acorde sem parar a mão.",
    tips: [
      "Bata o pé junto com o clique. A palheta desce quando o pé desce.",
      "Segure a palheta firme, mas com o pulso solto, como quem sacode água da mão.",
      "No \"Três e troca\", o 4º tempo é livre: use-o para levar a mão esquerda ao próximo acorde.",
    ],
    styleOf: ["Rock", "Pop", "Louvor"],
  },
  {
    level: 2,
    stage: "iniciante",
    title: "Colcheias para baixo",
    goal: "Oito palhetadas por compasso, todas para baixo, iguais. Depois, mais fortes no 2 e no 4.",
    tips: [
      "Conte \"1 e 2 e 3 e 4 e\". Cada sílaba é uma palhetada.",
      "O acento (↓ forte) cai no 2 e no 4, junto com a caixa da bateria. Os outros ficam mais leves.",
      "Se cansar o braço, o movimento está grande demais: use só o pulso.",
    ],
    styleOf: ["Punk", "Rock", "Ramones"],
  },
  {
    level: 3,
    stage: "iniciante",
    title: "A mão em pêndulo",
    goal: "A regra de ouro: a mão nunca para. Desce no tempo, sobe no contratempo, tocando ou não.",
    tips: [
      "As setas apagadas mostram o movimento no ar: a mão passa por cima das cordas sem tocar.",
      "Na subida, pegue só as 3 ou 4 cordas agudas, com menos força.",
      "Mantenha o mesmo balanço mesmo quando não toca. É isso que deixa a levada no tempo.",
    ],
    styleOf: ["Violão", "Pop", "Louvor"],
  },
  {
    level: 4,
    stage: "basico",
    title: "As subidas entram uma a uma",
    goal: "Acrescentar palhetadas para cima aos poucos, sem mudar o balanço da mão.",
    tips: [
      "Comece só com a subida do final do compasso. Quando estiver fácil, acrescente outra.",
      "A subida fica no \"e\" da contagem: 1 e 2 e…",
      "Errou? Não pare: deixe a mão balançando e volte a tocar no próximo tempo.",
    ],
    styleOf: ["Pop", "MPB", "Louvor"],
  },
  {
    level: 5,
    stage: "basico",
    title: "A batida que falta",
    goal: "Pular uma descida no meio do compasso (a mão desce no ar) e tocar a subida seguinte: a levada pop.",
    tips: [
      "Onde a seta está apagada, a mão desce mas passa por cima das cordas.",
      "Diga em voz alta \"baixo, baixo-cima, cima-baixo-cima\" enquanto toca.",
      "Essa é a levada mais usada do mundo no violão. Vale ficar dias nela.",
    ],
    styleOf: ["Pop", "Rock acústico", "Louvor"],
  },
  {
    level: 6,
    stage: "basico",
    title: "Acento e abafado",
    goal: "Dar dinâmica: palhetadas mais fortes e o abafado percussivo (✕) no lugar da caixa.",
    tips: [
      "Para o abafado, encoste a lateral da mão direita nas cordas logo depois de palhetar, ou afrouxe a mão esquerda.",
      "Comece com um abafado só no tempo 2. Depois coloque no 4 também.",
      "Acento não é velocidade: é a mesma mão, só mais forte.",
    ],
    styleOf: ["Pop", "Funk", "Reggae"],
  },
  {
    level: 7,
    stage: "intermediario",
    title: "Semicolcheias devagar",
    goal: "A mão dobra de velocidade (4 movimentos por tempo), mas começando com poucas palhetadas.",
    tips: [
      "BPM baixo! A 60 BPM, a mão já faz 4 movimentos por clique.",
      "Conte \"1 e a e, 2 e a e\". O \"1\" e o \"a\" descem, o \"e\" e o segundo \"e\" sobem.",
      "Movimento pequeno e perto das cordas. Quem cansa é quem levanta a mão demais.",
    ],
    styleOf: ["Folk", "Pop-rock", "Funk"],
  },
  {
    level: 8,
    stage: "intermediario",
    title: "Síncope e contratempo",
    goal: "Golpes fora do tempo: a 3 + 3 + 2, as levadas que começam na subida e o contratempo.",
    tips: [
      "Na síncope, o segundo golpe sai na subida. Deixe o pêndulo decidir a direção.",
      "Quando o compasso começa no ar, conte o \"1\" bem alto para não se perder.",
      "Grave-se: a síncope tende a acelerar sem a gente perceber.",
    ],
    styleOf: ["Pop", "Reggae", "Louvor"],
  },
]

const ex = exerciseFactory("mao-direita", "md", LEVELS)

const PROGRESSIONS = [
  // 1 — pulso
  ex(1, 1, "Um acorde, quatro tempos", [["Em"], ["Em"], ["Em"], ["Em"]], "seminimas", [50, 100],
    "Só a mão direita: quatro palhetadas iguais por compasso, coladas no clique.", { key: "Em" }),
  ex(1, 2, "Duas por compasso", [["Em"], ["Am"], ["Em"], ["Am"]], "minimas", [50, 100],
    "Palhetada no 1 e no 3. Troque de acorde com calma, sem atrasar.", { key: "Em" }),
  ex(1, 3, "Três e troca", [["G"], ["C"], ["G"], ["D"]], "seminimas-troca", [50, 100],
    "O 4º tempo fica livre para a mão esquerda trocar.", { key: "G" }),
  ex(1, 4, "Quatro sem folga", [["G"], ["C"], ["G"], ["D"]], "seminimas", [55, 110],
    "Agora sem o tempo livre: a troca acontece no ar, entre o 4 e o 1.", { key: "G" }),
  ex(1, 5, "Pulso em Lá", [["A"], ["D"], ["E"], ["A"]], "seminimas", [55, 110],
    "Pulso firme com acordes de A, D e E.", { key: "A" }),

  // 2 — colcheias para baixo
  ex(2, 1, "Oito para baixo", [["Em"], ["Em"], ["Am"], ["Am"]], "colcheias", [50, 100],
    "Oito palhetadas iguais por compasso. Conte \"1 e 2 e 3 e 4 e\".", { key: "Em" }),
  ex(2, 2, "Oito com troca", [["G"], ["C"], ["D"], ["G"]], "colcheias", [55, 110],
    "As mesmas oito, trocando de acorde a cada compasso.", { key: "G" }),
  ex(2, 3, "Acento no 2 e no 4", [["Em"], ["C"], ["G"], ["D"]], "colcheias-acento", [55, 110],
    "Mais forte no 2 e no 4, leve no resto. Ouça a diferença.", { key: "Em" }),
  ex(2, 4, "Acento em Lá", [["A"], ["D"], ["A"], ["E"]], "colcheias-acento", [60, 120],
    "O acento no 2 e no 4 com A, D e E.", { key: "A" }),
  ex(2, 5, "Colcheias com drive", [[E5], [E5], [A5], [A5]], "colcheias-acento", [60, 130], "As colcheias com acento, agora com power chords e distorção.",
    { key: "E", tone: "drive" }),

  // 3 — pêndulo
  ex(3, 1, "Pêndulo no ar", [["Em"], ["Em"], ["Am"], ["Am"]], "pendulo", [50, 100],
    "Toque só para baixo, mas suba a mão no ar entre os tempos. Siga as setas apagadas.", { key: "Em" }),
  ex(3, 2, "Pêndulo com troca", [["G"], ["C"], ["D"], ["G"]], "pendulo", [55, 110],
    "O mesmo balanço trocando de acorde.", { key: "G" }),
  ex(3, 3, "Baixo-cima leve", [["Em"], ["Em"], ["Am"], ["Am"]], "alternada", [50, 100],
    "Agora a subida toca, de leve, só nas cordas agudas.", { key: "Em" }),
  ex(3, 4, "Baixo-cima com troca", [["G"], ["D"], ["Em"], ["C"]], "alternada", [55, 110],
    "Baixo-cima o tempo todo, sem parar nas trocas.", { key: "G" }),
  ex(3, 5, "Alternada com acento", [["A"], ["D"], ["E"], ["D"]], "alternada-acento", [60, 120],
    "Baixo-cima com o acento no 2 e no 4.", { key: "A" }),

  // 4 — subidas uma a uma
  ex(4, 1, "Uma subida", [["G"], ["C"], ["G"], ["D"]], "sobe-1", [55, 110],
    "Quatro para baixo e uma subida no fim do compasso.", { key: "G" }),
  ex(4, 2, "Duas subidas", [["G"], ["Em"], ["C"], ["D"]], "balada", [55, 110],
    "Baixo, baixo-cima, baixo, baixo-cima: a levada básica de balada.", { key: "G" }),
  ex(4, 3, "Três subidas", [["C"], ["Am"], ["F"], ["G"]], "sobe-3", [55, 110],
    "Baixo, depois baixo-cima três vezes.", { key: "C" }),
  ex(4, 4, "Subida que some", [["D"], ["A"], ["Em"], ["G"]], "sobe-4", [55, 110],
    "Baixo-cima o tempo todo, menos no contratempo do 3.", { key: "D" }),
  ex(4, 5, "Balada em Lá", [["A"], ["E"], ["D"], ["A"]], "balada", [60, 120],
    "A levada de balada com A, E e D.", { key: "A" }),

  // 5 — a batida que falta
  ex(5, 1, "A batida que falta", [["Em"], ["Em"], ["C"], ["C"]], "falta-1", [50, 100],
    "No 3 a mão desce no ar e toca na subida. Comece num acorde só por compasso.", { key: "Em" }),
  ex(5, 2, "Pop-rock", [["G"], ["D"], ["Em"], ["C"]], "pop-rock", [55, 110],
    "Baixo, baixo-cima, cima-baixo-cima: a levada mais usada do mundo.", { key: "G" }),
  ex(5, 3, "Pop-rock em Ré", [["D"], ["A"], [Bm], ["G"]], "pop-rock", [60, 120],
    "A mesma levada com a pestana de Bm.", { key: "D" }),
  ex(5, 4, "Duas que faltam", [["C"], ["G"], ["Am"], ["F"]], "falta-2", [55, 110],
    "A mão passa no ar no 2 e no 3. Só as subidas soam ali.", { key: "C" }),
  ex(5, 5, "Pop-rock em Lá menor", [["Am"], ["F"], ["C"], ["G"]], "pop-rock", [60, 125],
    "A levada pop num tom menor.", { key: "Am" }),

  // 6 — acento e abafado
  ex(6, 1, "Um abafado no 2", [["G"], ["C"], ["G"], ["D"]], "chuck-2", [55, 110],
    "Um ✕ só no tempo 2. Seco e forte, como a caixa.", { key: "G" }),
  ex(6, 2, "Abafado no 2 e no 4", [["G"], ["D"], ["Em"], ["C"]], "pop-chuck", [60, 115],
    "Agora no 2 e no 4: a levada pop com percussão.", { key: "G" }),
  ex(6, 3, "Acento sem abafar", [["A"], ["E"], ["D"], ["E"]], "alternada-acento", [65, 125],
    "Dinâmica com a mão: forte no 2 e no 4, leve no resto.", { key: "A" }),
  ex(6, 4, "Abafado em Ré", [["D"], ["G"], ["A"], ["G"]], "pop-chuck", [65, 125],
    "A levada com abafado nos acordes de D, G e A.", { key: "D" }),

  // 7 — semicolcheias devagar
  ex(7, 1, "16 passos, só os tempos", [["Em"], ["Em"], ["Am"], ["Am"]], "semi-seminimas", [50, 90],
    "A mão faz quatro movimentos por tempo, mas toca só no tempo.", { key: "Em" }),
  ex(7, 2, "16 passos, colcheias", [["G"], ["C"], ["G"], ["D"]], "semi-colcheias", [50, 90],
    "Toca nas descidas de colcheia; as outras passam no ar.", { key: "G" }),
  ex(7, 3, "Baixo, baixo-cima", [["G"], ["Em"], ["C"], ["D"]], "folk-16", [50, 95],
    "Em cada tempo: baixo, baixo-cima. A base do folk.", { key: "G" }),
  ex(7, 4, "Galope de violão", [["C"], ["Am"], ["F"], ["G"]], "semi-sem-baixo", [50, 95],
    "Baixo-cima, pula a descida, cima: o balanço do pop-rock acústico.", { key: "C" }),
  ex(7, 5, "Semicolcheias cheias", [["Em7"], ["Em7"], ["A7"], ["A7"]], "semi-todas", [50, 95],
    "Dezesseis por compasso, alternadas. Mão leve!", { key: "Em" }),
  ex(7, 6, "Semicolcheias misturadas", [["D"], ["G"], ["A"], ["G"]], "semi-mista", [50, 95],
    "As células misturadas no mesmo compasso.", { key: "D" }),

  // 8 — síncope e contratempo
  ex(8, 1, "3 + 3 + 2 no pêndulo", [["G"], ["C"], ["G"], ["D"]], "sincope-pendulo", [55, 110],
    "Três golpes: no 1, na subida do 2 e no 4.", { key: "G" }),
  ex(8, 2, "Síncope com subidas", [["D"], ["A"], ["G"], ["A"]], "sincope-subidas", [55, 110],
    "A 3 + 3 + 2 preenchida com subidas.", { key: "D" }),
  ex(8, 3, "Começa na subida", [["Am"], ["G"], ["F"], ["E"]], "antecipa", [55, 110],
    "O 1 e o 3 passam no ar. Conte alto para não se perder.", { key: "Am" }),
  ex(8, 4, "Contratempo e fecho", [["A"], ["D"], ["E"], ["D"]], "contratempo-final", [60, 120],
    "Três subidas no contratempo e baixo-cima para fechar.", { key: "A" }),
  ex(8, 5, "Só na subida", [["C"], ["F"], ["G"], ["F"]], "contratempo", [60, 130],
    "Contratempo puro: a mão desce no ar e toca só na subida.", { key: "C" }),
]

export const MAO_DIREITA: Track = {
  id: "mao-direita",
  section: "progressoes",
  name: "Mão direita do zero",
  tagline: "Do pulso às semicolcheias, uma coisa nova por vez",
  description:
    "A escada da mão direita: cada exercício acrescenta um único detalhe ao anterior. Acordes fáceis e BPM baixo. Fique em cada um até sair sem pensar.",
  levels: LEVELS,
  progressions: PROGRESSIONS,
}
