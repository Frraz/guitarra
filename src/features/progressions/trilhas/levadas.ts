/**
 * Trilha de levadas e ritmos: acordes simples, um groove diferente por
 * exercício. O objetivo é a mão direita: 4/4, contratempo, 3/4, 6/8, shuffle e
 * dedilhado. Exercícios originais.
 */
import { A5, Bm, E5, exerciseFactory, r5, type Level, type Track } from "./types"

const LEVELS: Level[] = [
  {
    level: 1,
    stage: "basico",
    title: "4/4 essencial",
    goal: "Firmar o pulso em quatro tempos: semínimas, colcheias alternadas, a síncope 3 + 3 + 2 e as semicolcheias.",
    tips: [
      "Bata o pé no tempo. A mão direita acompanha o pé: desce quando o pé desce.",
      "Conte em voz alta: \"1 e 2 e 3 e 4 e\". O \"e\" é o contratempo, quando a mão sobe.",
      "Grave-se com o celular: o ouvido percebe atrasos que a mão não sente.",
    ],
    styleOf: ["Rock", "Pop", "Louvor"],
  },
  {
    level: 2,
    stage: "basico",
    title: "Contratempo e abafados",
    goal: "Tocar fora do tempo e usar a guitarra como percussão: ska, reggae, funk e o abafado do pop.",
    tips: [
      "No contratempo a mão desce sem tocar no tempo e toca só na subida.",
      "O abafado (✕) é a caixa da bateria na sua guitarra: forte e seco.",
      "No funk, a mão direita nunca para; quem decide se soa é a mão esquerda, apertando ou aliviando.",
    ],
    styleOf: ["Reggae", "Funk", "Pop"],
  },
  {
    level: 3,
    stage: "intermediario",
    title: "3/4: valsa",
    goal: "Três tempos por compasso, com o peso no 1. O ritmo de muitos hinos e baladas antigas.",
    tips: [
      "Conte \"1 2 3, 1 2 3\" com o 1 mais forte.",
      "Na valsa, o baixo no tempo 1 e o acorde no 2 e no 3: tum, tá, tá.",
      "Cuidado para não transformar em 4/4 sem perceber: o acorde troca a cada três tempos.",
    ],
    styleOf: ["Hinos", "Valsa", "Baladas"],
  },
  {
    level: 4,
    stage: "intermediario",
    title: "6/8: balada",
    goal: "Dois tempos, cada um dividido em três: 1-2-3 4-5-6. O balanço de baladas e de muitos louvores.",
    tips: [
      "O BPM aqui conta os dois tempos grandes (1 e 4). Cada um tem três colcheias dentro.",
      "Pense em \"bom-ba-da, bom-ba-da\".",
      "É diferente do 3/4: no 6/8 o peso cai no 1 e no 4.",
    ],
    styleOf: ["Baladas", "Louvor", "Blues lento"],
  },
  {
    level: 5,
    stage: "intermediario",
    title: "Shuffle e blues",
    goal: "Colcheias \"balançadas\": a primeira longa, a segunda curta. O groove do blues e do rock antigo.",
    tips: [
      "Pense em três colcheias por tempo, tocando só a 1ª e a 3ª: \"taaa-ta, taaa-ta\".",
      "Com power chords e palm mute, vira o boogie do hard rock.",
      "Mantenha o balanço mesmo nas trocas de acorde.",
    ],
    styleOf: ["Blues", "AC/DC", "Black Sabbath"],
  },
  {
    level: 6,
    stage: "intermediario",
    title: "Dedilhado",
    goal: "Tocar as cordas uma a uma: baixo primeiro e depois as agudas. A base de baladas e momentos de adoração.",
    tips: [
      "B é a nota mais grave do acorde (o baixo). 3, 2 e 1 são a 3ª, a 2ª e a 1ª corda.",
      "Com palheta: baixo para baixo e as agudas alternando. Com dedos: polegar no baixo, indicador, médio e anelar nas cordas 3, 2 e 1.",
      "Monte o acorde inteiro antes de começar e deixe todas as notas soarem juntas.",
    ],
    styleOf: ["Baladas", "Louvor", "Rock acústico"],
  },
  {
    level: 7,
    stage: "intermediario",
    title: "Nordeste: baião e xote",
    goal: "O balanço nordestino: a célula 3 + 3 + 2 do baião e o arrastado do xote.",
    tips: [
      "O baião é a síncope 3 + 3 + 2 em semicolcheias: \"tum… ta-ca tum\".",
      "No xote, o baixo marca o 1 e o 3 e o acorde arrasta no meio, sem pressa.",
      "Pense na zabumba: o baixo é o grave, o acorde é o \"bacalhau\".",
    ],
    styleOf: ["Luiz Gonzaga", "Forró pé-de-serra", "Dominguinhos"],
  },
  {
    level: 8,
    stage: "avancado",
    title: "Samba e pagode",
    goal: "Semicolcheias com síncope: o polegar marca o baixo e os dedos (ou a palheta) fazem o tamborim.",
    tips: [
      "No samba de violão, o polegar toca em todo tempo, firme como o surdo.",
      "Os dedos (p) beliscam as três cordas agudas juntas, sempre no contratempo.",
      "No pagode com palheta, o abafado (✕) é o que dá o \"tcha-ca\". A mão não para.",
    ],
    styleOf: ["Samba", "Pagode", "Partido-alto"],
  },
  {
    level: 9,
    stage: "avancado",
    title: "Bossa nova e MPB",
    goal: "Toque com os dedos: polegar no baixo e pinça nas agudas, com acordes com sétima.",
    tips: [
      "Sem palheta. Polegar nas cordas graves; indicador, médio e anelar nas três agudas.",
      "P é a pinça com o baixo junto; p é só a pinça das agudas.",
      "Volume baixo e mão relaxada: a bossa é quase falada.",
    ],
    styleOf: ["Bossa nova", "MPB", "Jazz brasileiro"],
  },
  {
    level: 10,
    stage: "avancado",
    title: "Sertanejo, guarânia e reggae",
    goal: "Levadas populares do Brasil: o sertanejo, a guarânia arrastada e o reggae no contratempo.",
    tips: [
      "No sertanejo, o baixo abre o compasso e o acorde vem em baixo-cima.",
      "A guarânia é um 3/4 com as subidas arrastadas: não corra.",
      "No reggae, o acorde é curto: toque e já alivie a mão esquerda.",
    ],
    styleOf: ["Sertanejo", "Guarânia", "Reggae nacional"],
  },
]

const ex = exerciseFactory("levadas", "lv", LEVELS)

const PROGRESSIONS = [
  // 1 — 4/4 essencial
  ex(1, 1, "Pulso firme", [["G"], ["C"], ["G"], ["D"]], "seminimas", [60, 110],
    "Quatro palhetadas iguais por compasso, coladas no clique.", { key: "G" }),
  ex(1, 2, "Pêndulo", [["Am"], ["G"], ["C"], ["E"]], "alternada", [70, 120],
    "Colcheias para baixo e para cima com o mesmo volume.", { key: "Am" }),
  ex(1, 3, "Síncope 3 + 3 + 2", [["D"], ["G"], ["D"], ["A"]], "sincope-332", [70, 120],
    "Três golpes por compasso, no 1, no \"e\" do 2 e no 4.", { key: "D" }),
  ex(1, 4, "Semicolcheias", [["G"], ["Em"], ["C"], ["D"]], "folk-16", [60, 100],
    "A mão em semicolcheias contínuas: baixo, baixo-cima em cada tempo.", { key: "G" }),

  // 2 — contratempo e abafados
  ex(2, 1, "Só na subida", [["A"], ["D"], ["E"], ["D"]], "contratempo", [70, 130],
    "Tocar só para cima, entre os cliques. A mão desce no tempo sem tocar.", { key: "A" }),
  ex(2, 2, "Pop com abafado", [["G"], ["D"], ["Em"], ["C"]], "pop-chuck", [70, 120],
    "Abafado forte no 2 e no 4, como a caixa da bateria.", { key: "G" }),
  ex(2, 3, "Funk", [["Em7"], ["A7"], ["Em7"], ["A7"]], "funk-16", [60, 100],
    "Semicolcheias sem parar; o acorde só soa onde a levada manda.", { key: "Em" }),
  ex(2, 4, "Rock no 2 e no 4", [["A"], ["D"], ["E"], ["D"]], "rock-24", [80, 140],
    "Abafados constantes e o acorde aberto junto com a caixa.", { key: "A" }),

  // 3 — 3/4
  ex(3, 1, "Três para baixo", [["G"], ["C"], ["D"], ["G"]], "seminimas-34", [60, 110],
    "Sentir o compasso de três tempos, com o 1 mais forte.", { key: "G" }),
  ex(3, 2, "Valsa", [["C"], ["G7"], ["G7"], ["C"]], "valsa", [70, 130],
    "Baixo no 1 e o acorde no 2 e no 3: tum, tá, tá.", { key: "C" }),
  ex(3, 3, "Valsa com colcheias", [["D"], ["G"], ["A"], ["D"]], "valsa-colcheias", [60, 110],
    "Três tempos com baixo-cima no 2 e no 3.", { key: "D" }),
  ex(3, 4, "Valsa menor", [["Am"], ["Dm"], ["E"], ["Am"]], "valsa", [70, 130],
    "A valsa no tom menor, com o E preparando a volta.", { key: "Am" }),

  // 4 — 6/8
  ex(4, 1, "6/8 em dois", [["C"], ["Am"], ["F"], ["G"]], "pulso-68", [40, 70],
    "Duas palhetadas por compasso, no 1 e no 4, contando 1-2-3 4-5-6.", { key: "C" }),
  ex(4, 2, "Balada 6/8", [["G"], ["Em"], ["C"], ["D"]], "balada-68", [40, 70],
    "Baixo no 1 e no 4, cima no 3 e no 6.", { key: "G" }),
  ex(4, 3, "Rock 6/8", [["Em"], ["C"], ["G"], ["D"]], "rock-68", [45, 80],
    "6/8 com peso: acorde aberto no 1 e no 4 e abafados no meio.", { key: "Em", tone: "drive" }),
  ex(4, 4, "Balada com baixo descendo", [["D"], ["A/C#"], [Bm], ["G"]], "balada-68", [40, 70],
    "O 6/8 com inversão e pestana.", { key: "D" }),

  // 5 — shuffle
  ex(5, 1, "Shuffle em Lá", [["A"], ["D"], ["A"], ["E"]], "shuffle", [60, 110],
    "Baixo longo, cima curto, sem perder o balanço nas trocas.", { key: "A" }),
  ex(5, 2, "Boogie abafado", [[E5], [A5], [E5], [r5("B")]], "shuffle-pm", [70, 130],
    "Shuffle com power chords e palm mute: o boogie do hard rock.", { key: "E" }),
  ex(5, 3, "Shuffle com sétimas", [["G7"], ["C7"], ["G7"], ["D7"]], "shuffle", [60, 110],
    "Os acordes com sétima no balanço do blues.", { key: "G" }),
  ex(5, 4, "Turnaround", [["E7"], ["A7"], ["B7"], ["A7"]], "shuffle", [70, 120],
    "O final do blues, que leva de volta ao início.", { key: "E" }),

  // 6 — dedilhado
  ex(6, 1, "Dedilhado simples", [["C"], ["Am"], ["F"], ["G"]], "dedilhado-lento", [50, 90],
    "Uma nota por tempo: baixo, 3ª, 2ª e 1ª corda.", { key: "C" }),
  ex(6, 2, "Arpejo em colcheias", [["G"], ["Em"], ["C"], ["D"]], "dedilhado-44", [50, 90],
    "O arpejo das baladas, indo e voltando nas cordas agudas.", { key: "G" }),
  ex(6, 3, "Arpejo em 3/4", [["D"], ["G"], ["A"], ["D"]], "dedilhado-34", [50, 90],
    "Seis notas por compasso, subindo e descendo.", { key: "D" }),
  ex(6, 4, "Arpejo em 6/8", [["Em"], ["C"], ["G"], ["D"]], "dedilhado-68", [40, 70],
    "O dedilhado que embala baladas em 6/8.", { key: "Em" }),

  // 7 — nordeste
  ex(7, 1, "Baião em Ré", [["D"], ["D"], ["G"], ["A7"]], "baiao", [50, 90],
    "A célula do baião, duas vezes por compasso.", { key: "D" }),
  ex(7, 2, "Baião menor", [["Am"], ["Am"], ["Dm"], ["E7"]], "baiao", [50, 95],
    "O baião num tom menor, com o E7 puxando a volta.", { key: "Am" }),
  ex(7, 3, "Xote", [["G"], ["C"], ["D7"], ["G"]], "xote", [50, 90],
    "Baixo no 1 e no 3 e o acorde arrastado no meio.", { key: "G" }),
  ex(7, 4, "Xote em Lá", [["A"], ["D"], ["E7"], ["A"]], "xote", [55, 100],
    "O xote com A, D e E7.", { key: "A" }),

  // 8 — samba e pagode
  ex(8, 1, "Samba em Ré", [["D"], ["B7"], ["Em"], ["A7"]], "samba", [45, 80],
    "Polegar em todo tempo e os dedos no contratempo.", { key: "D" }),
  ex(8, 2, "Samba menor", [["Am"], ["E7"], ["E7"], ["Am"]], "samba", [45, 80],
    "O samba num tom menor, com a tensão do E7.", { key: "Am" }),
  ex(8, 3, "Pagode", [["C"], ["A7"], ["Dm"], ["G7"]], "pagode", [45, 85],
    "Semicolcheias com abafado: o \"tcha-ca\" do pagode.", { key: "C" }),
  ex(8, 4, "Pagode em Sol", [["G"], ["E7"], ["Am"], ["D7"]], "pagode", [50, 90],
    "O I-VI-II-V do samba, com a levada de pagode.", { key: "G" }),

  // 9 — bossa e MPB
  ex(9, 1, "Bossa em Dó", [["Cmaj7"], ["Cmaj7"], ["Dm7"], ["G7"]], "bossa", [50, 90],
    "Polegar no baixo e os dedos sincopados, com acordes com sétima.", { key: "C" }),
  ex(9, 2, "Bossa menor", [["Am7"], ["Dm7"], ["E7"], ["Am7"]], "bossa", [50, 90],
    "A bossa num tom menor.", { key: "Am" }),
  ex(9, 3, "Balada MPB", [["G"], ["Em7"], ["Am7"], ["D7"]], "mpb", [50, 85],
    "Baixo e agudas juntos, arpejo e pinça.", { key: "G" }),
  ex(9, 4, "Bossa em Ré", [["Dmaj7"], ["Em7"], ["A7"], ["Dmaj7"]], "bossa", [55, 95],
    "A bossa com Dmaj7, Em7 e A7.", { key: "D" }),

  // 10 — sertanejo, guarânia e reggae
  ex(10, 1, "Sertanejo", [["G"], ["D"], ["Em"], ["C"]], "sertanejo", [60, 110],
    "Baixo no 1 e o acorde em baixo-cima.", { key: "G" }),
  ex(10, 2, "Guarânia", [["D"], ["A7"], ["A7"], ["D"]], "guarania", [60, 110],
    "3/4 com as subidas arrastadas.", { key: "D" }),
  ex(10, 3, "Reggae", [["Am"], ["G"], ["Am"], ["G"]], "reggae", [60, 100],
    "Acorde curto só no 2 e no 4.", { key: "Am" }),
  ex(10, 4, "Reggae duplo", [["C"], ["F"], ["G"], ["F"]], "reggae-duplo", [60, 100],
    "Dois golpes curtos no 2 e no 4.", { key: "C" }),
]

export const LEVADAS: Track = {
  id: "levadas",
  section: "progressoes",
  name: "Levadas e ritmos",
  tagline: "Estilos: valsa, 6/8, shuffle, dedilhado, baião, samba, bossa e reggae",
  description:
    "Um estilo diferente em cada exercício, para a mão direita ficar pronta para qualquer música: do 4/4 ao 6/8, do shuffle ao baião, ao samba e à bossa nova. Se algo aqui parecer difícil, volte à trilha Mão direita do zero.",
  levels: LEVELS,
  progressions: PROGRESSIONS,
}
