/**
 * Trilha de louvor: Harpa Cristã e música gospel.
 *
 * Exercícios originais com as progressões, levadas e tons mais comuns nos
 * hinos e no louvor congregacional (marcha, valsa, 6/8, baixo caminhante,
 * acordes suspensos) e no rock gospel com guitarra distorcida. Os artistas
 * citados usam esse tipo de som; os exercícios não são transcrições de músicas.
 */
import { A5, barA, Bm, Csm, E5, exerciseFactory, r5, r6, type Level, type Track } from "./types"

const LEVELS: Level[] = [
  {
    level: 1,
    stage: "basico",
    title: "Hinos de três acordes",
    goal: "Os hinos da Harpa Cristã usam muito I, IV e V (com sétima). Aqui eles vêm em marcha: baixo e acorde alternados.",
    tips: [
      "Em Sol: G, C e D. Em Ré: D, G e A. Em Dó: C, F e G. É sempre a mesma \"família\" de três acordes.",
      "O acorde com sétima (D7, A7, G7) aparece antes de voltar ao acorde principal: ele \"chama\" o final.",
      "Na marcha, o baixo (B) é a nota mais grave do acorde e o acorde vem logo depois.",
    ],
    styleOf: ["Harpa Cristã", "Hinos congregacionais"],
  },
  {
    level: 2,
    stage: "basico",
    title: "Hinos em 3/4 e 6/8",
    goal: "Muitos hinos são em valsa (3/4) ou em 6/8. Treine o balanço desses compassos com acordes conhecidos.",
    tips: [
      "3/4: conte 1 2 3, com o baixo no 1.",
      "6/8: conte 1-2-3 4-5-6, com o peso no 1 e no 4. O BPM conta os dois tempos grandes.",
      "Cante a melodia por cima, mesmo baixinho: ajuda a sentir onde o acorde troca.",
    ],
    styleOf: ["Harpa Cristã", "Corinhos"],
  },
  {
    level: 3,
    stage: "basico",
    title: "Louvor moderno",
    goal: "As progressões que mais aparecem no louvor atual, nos tons mais usados pelos ministérios: Sol, Ré e Mi.",
    tips: [
      "I–V–vi–IV (G D Em C) é a progressão mais tocada do louvor e do pop.",
      "IV–V–vi (C D Em) é a subida típica do pré-refrão para o refrão.",
      "Em Mi aparecem B e C♯m de pestana: o tom de muitas vozes potentes.",
    ],
    styleOf: ["Anderson Freire", "Voz da Verdade", "Louvor congregacional"],
  },
  {
    level: 4,
    stage: "intermediario",
    title: "Baixo caminhante",
    goal: "Inversões que fazem o baixo andar nota a nota, ligando os acordes. Marca registrada das baladas gospel.",
    tips: [
      "D/F♯ é o Ré com o Fá♯ no baixo; G/B é o Sol com o Si no baixo.",
      "Acentue a nota do baixo para ouvir a linha descendo: Sol, Fá♯, Mi…",
      "Nas inversões, palhete a partir da corda do baixo, não da 6ª.",
    ],
    styleOf: ["Anderson Freire", "Voz da Verdade", "Cassiane"],
  },
  {
    level: 5,
    stage: "intermediario",
    title: "Cores do gospel",
    goal: "Os acordes que dão o \"sabor\" do louvor: sus4 que resolve, add9, sétima maior, o acorde menor emprestado e o ii–V–I.",
    tips: [
      "Dsus4 → D: a tensão que se resolve, muito usada nos finais de frase.",
      "IV → iv (C → Cm em Sol) é aquele momento emocionante antes de voltar ao acorde principal.",
      "ii–V–I (Am7 D7 G) é o caminho mais forte para chegar ao tom.",
    ],
    styleOf: ["Cassiane", "Lázaro", "Voz da Verdade"],
  },
  {
    level: 6,
    stage: "intermediario",
    title: "Dedilhado de adoração",
    goal: "Arpejos para os momentos de adoração: suaves, com o acorde inteiro soando.",
    tips: [
      "Monte o acorde inteiro e só depois dedilhe; deixe as notas se misturarem.",
      "Toque mais leve que nas levadas: o dedilhado acompanha a voz, não compete com ela.",
      "No 6/8, o baixo cai no 1 e no 4.",
    ],
    styleOf: ["Momentos de adoração", "Baladas gospel"],
  },
  {
    level: 7,
    stage: "avancado",
    title: "Rock gospel com drive",
    goal: "A guitarra distorcida das gravações de louvor: power chords nos tons de louvor, acentos de banda e peso no refrão.",
    tips: [
      "Use pouco ganho: no louvor a distorção é encorpada, mas cada acorde ainda precisa ser claro.",
      "Os acentos acompanham a bateria: abra o acorde junto com a caixa.",
      "No palco, toque menos: deixe espaço para a voz e para o teclado.",
    ],
    styleOf: ["Gravações ao vivo de louvor", "Rock gospel"],
  },
]

const ex = exerciseFactory("louvor", "lo", LEVELS)

const PROGRESSIONS = [
  // 1 — hinos de três acordes
  ex(1, 1, "Hino em Sol", [["G"], ["C"], ["G"], ["D"], ["G"], ["C"], ["D7"], ["G"]], "marcha", [60, 100],
    "I–IV–V em marcha, terminando com D7 → G.", { key: "G" }),
  ex(1, 2, "Hino em Ré", [["D"], ["G"], ["D"], ["A7"], ["D"], ["G"], ["A7"], ["D"]], "marcha-colcheias", [60, 100],
    "Marcha com baixo e acorde baixo-cima, em Ré.", { key: "D" }),
  ex(1, 3, "Hino em Dó", [["C"], ["F"], ["C"], ["G7"], ["C"], ["F"], ["G7"], ["C"]], "marcha", [60, 100],
    "O mesmo caminho em Dó, com F e G7.", { key: "C" }),
  ex(1, 4, "Hino em Lá", [["A"], ["D"], ["A"], ["E7"], ["A"], ["D"], ["E7"], ["A"]], "marcha-colcheias", [60, 110],
    "I–IV–V em Lá, com E7 chamando o final.", { key: "A" }),

  // 2 — hinos em 3/4 e 6/8
  ex(2, 1, "Valsa em Sol", [["G"], ["G"], ["C"], ["G"], ["D"], ["D7"], ["G"], ["G"]], "valsa", [70, 130],
    "Oito compassos de valsa, como num hino em 3/4.", { key: "G" }),
  ex(2, 2, "Valsa em Ré", [["D"], [Bm], ["G"], ["A7"]], "valsa-colcheias", [60, 110],
    "3/4 com o Bm de pestana e o A7 voltando para o Ré.", { key: "D" }),
  ex(2, 3, "Hino em 6/8", [["G"], ["C"], ["D"], ["G"]], "balada-68", [40, 70],
    "O balanço congregacional em 6/8.", { key: "G" }),
  ex(2, 4, "Clamor em 6/8", [["Am"], ["Dm"], ["G"], ["C"]], "balada-68", [40, 70],
    "6/8 começando no tom menor e terminando no maior.", { key: "C" }),

  // 3 — louvor moderno
  ex(3, 1, "I–V–vi–IV em Sol", [["G"], ["D"], ["Em"], ["C"]], "pop-rock", [60, 110],
    "A progressão mais tocada do louvor.", { key: "G" }),
  ex(3, 2, "vi–IV–I–V em Ré", [[Bm], ["G"], ["D"], ["A"]], "pop-rock", [60, 110],
    "A mesma família de acordes, começando pelo menor.", { key: "D" }),
  ex(3, 3, "Subida para o refrão", [["C"], ["D"], ["Em"], ["Em"], ["C"], ["D"], ["G"], ["G"]], "pop-chuck", [60, 110],
    "IV–V–vi e IV–V–I: o caminho do pré-refrão para o refrão.", { key: "G" }),
  ex(3, 4, "Louvor em Mi", [["E"], [barA("B")], [Csm], ["A"]], "pop-rock", [60, 110],
    "I–V–vi–IV em Mi, com B e C♯m de pestana.", { key: "E" }),

  // 4 — baixo caminhante
  ex(4, 1, "Descida em Sol", [["G"], ["D/F#"], ["Em"], ["C"], ["G"], ["D/F#"], ["C"], ["D"]], "balada", [60, 100],
    "Sol, Fá♯, Mi no baixo: a abertura de muitas baladas gospel.", { key: "G" }),
  ex(4, 2, "Descida em Dó", [["C"], ["G/B"], ["Am"], ["F"], ["C"], ["G/B"], ["F"], ["G"]], "pop-rock", [60, 100],
    "Dó, Si, Lá no baixo com a levada pop-rock.", { key: "C" }),
  ex(4, 3, "Descida em Ré", [["D"], ["A/C#"], [Bm], ["G"], ["D"], ["A/C#"], ["G"], ["A"]], "balada", [60, 100],
    "Ré, Dó♯, Si no baixo, com o Bm de pestana.", { key: "D" }),
  ex(4, 4, "Baixo que sobe", [["C"], ["C/E"], ["F"], ["G"], ["Am"], ["Am/G"], ["F"], ["G"]], "pop-chuck", [60, 100],
    "Primeiro o baixo sobe, depois desce: movimento contínuo.", { key: "C" }),

  // 5 — cores do gospel
  ex(5, 1, "Suspensão que resolve", [["D"], ["Dsus4", "D"], ["G"], ["Asus4", "A"]], "balada", [60, 100],
    "sus4 → maior na metade do compasso: tensão e alívio.", { key: "D" }),
  ex(5, 2, "Nona e sétima", [["Cadd9"], ["G"], ["Em7"], ["Dsus4"]], "pop-rock", [60, 100],
    "Os acordes \"abertos\" do louvor moderno, com os dedos 3 e 4 parados.", { key: "G" }),
  ex(5, 3, "O acorde emprestado", [["G"], ["C"], [barA("C", "m")], ["G"]], "balada", [60, 100],
    "C → Cm → G: o IV maior vira menor antes de voltar.", { key: "G" }),
  ex(5, 4, "ii–V–I", [["Am7"], ["D7"], ["G"], ["Em7"], ["Am7"], ["D7"], ["G"], ["G"]], "balada", [60, 100],
    "Am7 → D7 → G: o caminho mais forte para o acorde principal.", { key: "G" }),

  // 6 — dedilhado de adoração
  ex(6, 1, "Adoração em Sol", [["G"], ["Cadd9"], ["Em7"], ["Dsus4"]], "dedilhado-44", [50, 80],
    "Arpejo suave com os acordes de louvor.", { key: "G" }),
  ex(6, 2, "Adoração em 6/8", [["D"], ["A/C#"], [Bm], ["G"]], "dedilhado-68", [40, 65],
    "Dedilhado em 6/8 com o baixo descendo.", { key: "D" }),
  ex(6, 3, "Hino dedilhado", [["C"], ["F"], ["G"], ["C"]], "dedilhado-34", [50, 90],
    "Um hino em 3/4, só com arpejos.", { key: "C" }),
  ex(6, 4, "Adoração em Lá menor", [["Am"], ["F"], ["C"], ["G"]], "dedilhado-44", [50, 80],
    "vi–IV–I–V dedilhado, como nos momentos de oração.", { key: "C" }),

  // 7 — rock gospel com drive
  ex(7, 1, "Drive em Mi", [[E5], [r5("B")], [r5("Cs")], [A5]], "rock-24", [70, 130],
    "I–V–vi–IV em power chords, com acento no 2 e no 4.", { key: "E", tone: "drive" }),
  ex(7, 2, "Acentos de banda", [[r6("G")], [r5("D")], [E5], [r5("C")]], "acento-pm", [70, 130],
    "G – D – Em – C em power chords, com acentos.", { key: "G", tone: "drive" }),
  ex(7, 3, "Refrão com peso", [[r5("D")], [r6("A")], [r6("B")], [r6("G")]], "sincope-332", [70, 130],
    "Ré – Lá – Si – Sol com síncope, como num refrão de gravação ao vivo.", { key: "D", tone: "drive" }),
  ex(7, 4, "Peso em 6/8", [[E5], [r6("C")], [r6("G")], [r5("D")]], "rock-68", [50, 85],
    "6/8 com drive: o balanço pesado de baladas de louvor.", { key: "Em", tone: "drive" }),
]

export const LOUVOR: Track = {
  id: "louvor",
  section: "progressoes",
  name: "Louvor e Harpa Cristã",
  tagline: "Hinos, louvor moderno, baixo caminhante e drive",
  description:
    "Dos hinos da Harpa Cristã em marcha, valsa e 6/8 até o louvor moderno, com inversões, acordes suspensos, dedilhados de adoração e a guitarra com drive das gravações.",
  levels: LEVELS,
  progressions: PROGRESSIONS,
}
