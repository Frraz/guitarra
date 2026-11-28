/**
 * Trilha "Campo harmônico e tons": as progressões mais usadas da música,
 * escritas em graus (I, IV, V, vi…) e tocadas em vários tons. A ideia é
 * enxergar o desenho da harmonia e conseguir tocar qualquer música em
 * qualquer tom. Os graus aparecem ligados no player.
 */
import { barA, barE, Bm, Csm, exerciseFactory, Fsm, type Level, type Track } from "./types"

const LEVELS: Level[] = [
  {
    level: 1,
    stage: "basico",
    title: "Campo maior: Dó, Sol e Ré",
    goal: "As progressões I–IV–V e I–V–vi–IV nos três tons mais fáceis do violão.",
    tips: [
      "Em cada tom maior, os acordes I, IV e V são maiores, e o ii, o iii e o vi são menores.",
      "I–V–vi–IV é a progressão de centenas de músicas pop e de louvor. Decore o som dela.",
      "Ligue \"Mostrar graus\" e fale o grau em voz alta na troca: \"um, cinco, seis, quatro\".",
    ],
    styleOf: ["Pop", "Louvor", "Rock"],
  },
  {
    level: 2,
    stage: "basico",
    title: "Lá e Mi: os tons do rock",
    goal: "As mesmas progressões em Lá e Mi. Perceba que o desenho (os graus) não muda.",
    tips: [
      "Mesmos graus, outros acordes: I–V–vi–IV em Lá é A–E–F♯m–D.",
      "Use o seletor de Tom para ouvir a mesma progressão em outro tom.",
      "Em Mi, o V costuma virar B7 para evitar a pestana.",
    ],
    styleOf: ["Rock", "Blues", "Pop"],
  },
  {
    level: 3,
    stage: "intermediario",
    title: "Tons com pestana",
    goal: "Fá, Si♭, Si e Mi♭: os tons que pedem pestana (ou capotraste).",
    tips: [
      "O player sugere uma casa de capotraste para tocar com acordes abertos.",
      "Pestana na forma de Mi (raiz na 6ª) e na forma de Lá (raiz na 5ª) cobrem qualquer tom.",
      "Troque de forma para a mão andar pouco: I na 6ª corda, IV e V na 5ª.",
    ],
    styleOf: ["Louvor", "Pop", "Soul"],
  },
  {
    level: 4,
    stage: "intermediario",
    title: "Campo menor",
    goal: "Os tons menores: i, iv e v menores; III, VI e VII maiores.",
    tips: [
      "Todo tom menor tem um maior relativo com as mesmas notas: Lá menor ↔ Dó maior.",
      "i–VI–VII é o som épico do rock e do metal.",
      "Graus em minúsculas = acordes menores.",
    ],
    styleOf: ["Rock", "Metal", "Baladas"],
  },
  {
    level: 5,
    stage: "avancado",
    title: "ii–V–I com tétrades",
    goal: "A cadência mais importante do jazz e da bossa, com acordes de quatro notas.",
    tips: [
      "ii7 (menor com sétima) → V7 (dominante) → Imaj7 (sétima maior).",
      "Sinta a tensão do V7 se resolvendo no I.",
      "Em Fá, o Gm7 e o C7 pedem pestana.",
    ],
    styleOf: ["Bossa nova", "Jazz", "MPB"],
  },
  {
    level: 6,
    stage: "avancado",
    title: "V7 no menor e dominantes secundários",
    goal: "O acorde que \"puxa\" para outro: o V7 do tom menor e o V7 de outros graus.",
    tips: [
      "No tom menor, o v vira V7 (E7 em Lá menor): é a escala menor harmônica.",
      "A7 em Dó puxa para o Dm: é o \"V7 do ii\", um dominante secundário.",
      "Ouça como cada X7 quer resolver uma quarta acima.",
    ],
    styleOf: ["Samba", "Choro", "Gospel"],
  },
  {
    level: 7,
    stage: "avancado",
    title: "Empréstimo modal",
    goal: "Acordes emprestados do tom menor: ♭VII, ♭VI e iv. O som do rock clássico e do louvor moderno.",
    tips: [
      "O ♭VII (C em Ré) dá o som de rock que não está no campo maior.",
      "O iv menor (Cm em Sol) é o \"acorde que dá saudade\".",
      "I–♭VI–♭VII–I é a cadência épica do rock e do metal.",
    ],
    styleOf: ["Rock clássico", "Louvor moderno", "Metal"],
  },
]

const ex = exerciseFactory("harmonia", "hm", LEVELS)

const F = "F"
const Bb = barA("Bb")
const Eb = barA("Eb")
const B = barA("B")
const Gsm = barE("Gs", "m")
const Fs = barE("Fs")
const Cm = barA("C", "m")
const Ab = barE("Gs")
const Gm = barE("G", "m")
const Gm7 = barE("G", "m7")
const Gmaj7 = barE("G", "maj7")

const PROGRESSIONS = [
  // 1 — Dó, Sol, Ré
  ex(1, 1, "I–IV–V em Dó", [["C"], ["F"], ["G"], ["C"]], "balada", [60, 110],
    "C = I, F = IV, G = V. A progressão mais básica da música.", { key: "C" }),
  ex(1, 2, "I–IV–V em Sol", [["G"], ["C"], ["D"], ["G"]], "balada", [60, 110],
    "O mesmo desenho em Sol: G = I, C = IV, D = V.", { key: "G" }),
  ex(1, 3, "I–V–vi–IV em Sol", [["G"], ["D"], ["Em"], ["C"]], "pop-rock", [60, 115],
    "A progressão do pop e do louvor.", { key: "G" }),
  ex(1, 4, "I–vi–IV–V em Ré", [["D"], [Bm], ["G"], ["A"]], "pop-rock", [60, 115],
    "A progressão dos anos 50, que volta sempre.", { key: "D" }),

  // 2 — Lá e Mi
  ex(2, 1, "I–IV–V em Lá", [["A"], ["D"], ["E"], ["A"]], "balada", [60, 115],
    "A = I, D = IV, E = V.", { key: "A" }),
  ex(2, 2, "I–V–vi–IV em Lá", [["A"], ["E"], [Fsm], ["D"]], "pop-rock", [60, 115],
    "O I–V–vi–IV em Lá, com a pestana de F♯m.", { key: "A" }),
  ex(2, 3, "I–IV–V7 em Mi", [["E"], ["A"], ["B7"], ["E"]], "balada", [60, 115],
    "Em Mi, o V vira B7, sem pestana.", { key: "E" }),
  ex(2, 4, "I–V–vi–IV em Mi", [["E"], [B], [Csm], ["A"]], "pop-rock", [60, 115],
    "O I–V–vi–IV em Mi, com B e C♯m em pestana.", { key: "E" }),

  // 3 — pestana
  ex(3, 1, "I–V–vi–IV em Fá", [[F], ["C"], ["Dm"], [Bb]], "pop-rock", [55, 110],
    "O I–V–vi–IV em Fá, com o B♭ em pestana.", { key: "F" }),
  ex(3, 2, "I–IV–V em Si♭", [[Bb], [Eb], [F], [Bb]], "balada", [55, 110],
    "Tom de metais e de muitos louvores: tudo em pestana.", { key: "Bb" }),
  ex(3, 3, "I–vi–IV–V em Si", [[B], [Gsm], ["E"], [Fs]], "pop-rock", [55, 110],
    "Si maior: pestanas na forma de Lá e de Mi.", { key: "B" }),
  ex(3, 4, "I–V–vi–IV em Mi♭", [[Eb], [Bb], [Cm], [Ab]], "pop-rock", [55, 110],
    "Mi♭: o tom de quem canta junto com a banda afinada meio tom abaixo.", { key: "Eb" }),

  // 4 — menor
  ex(4, 1, "i–iv–v em Lá menor", [["Am"], ["Dm"], ["Em"], ["Am"]], "balada", [60, 115],
    "Am = i, Dm = iv, Em = v.", { key: "Am" }),
  ex(4, 2, "i–VI–VII em Mi menor", [["Em"], ["C"], ["D"], ["Em"]], "pop-rock", [60, 120],
    "O som épico do rock: i–VI–VII.", { key: "Em" }),
  ex(4, 3, "i–VII–VI–VII em Lá menor", [["Am"], ["G"], [F], ["G"]], "pop-rock", [60, 120],
    "A descida i–VII–VI, que volta pelo VII.", { key: "Am" }),
  ex(4, 4, "i–iv–VII–III em Ré menor", [["Dm"], [Gm], ["C"], [F]], "balada", [60, 115],
    "Ciclo de quartas no tom menor.", { key: "Dm" }),

  // 5 — ii–V–I
  ex(5, 1, "ii–V–I em Dó", [["Dm7"], ["G7"], ["Cmaj7"], ["Cmaj7"]], "balada", [55, 105],
    "Dm7 → G7 → Cmaj7.", { key: "C" }),
  ex(5, 2, "ii–V–I em Sol", [["Am7"], ["D7"], [Gmaj7], [Gmaj7]], "balada", [55, 105],
    "Am7 → D7 → Gmaj7.", { key: "G" }),
  ex(5, 3, "ii–V–I em Ré", [["Em7"], ["A7"], ["Dmaj7"], ["Dmaj7"]], "balada", [55, 105],
    "Em7 → A7 → Dmaj7.", { key: "D" }),
  ex(5, 4, "ii–V–I em Fá", [[Gm7], ["C7"], ["Fmaj7"], ["Fmaj7"]], "balada", [55, 105],
    "Gm7 → C7 → Fmaj7.", { key: "F" }),

  // 6 — dominantes
  ex(6, 1, "i–iv–V7 em Lá menor", [["Am"], ["Dm"], ["E7"], ["Am"]], "balada", [60, 115],
    "O E7 (V7) puxa de volta para o Am.", { key: "Am" }),
  ex(6, 2, "i–VI–iv–V7 em Mi menor", [["Em"], ["C"], ["Am"], ["B7"]], "pop-rock", [60, 115],
    "O B7 no fim prepara a volta ao Em.", { key: "Em" }),
  ex(6, 3, "I–VI7–ii–V7 em Dó", [["C"], ["A7"], ["Dm"], ["G7"]], "balada", [60, 115],
    "A7 é o V7 do Dm: um dominante secundário.", { key: "C" }),
  ex(6, 4, "I–III7–vi–IV em Sol", [["G"], ["B7"], ["Em"], ["C"]], "pop-rock", [60, 115],
    "B7 puxa para o Em: o V7 do vi.", { key: "G" }),

  // 7 — empréstimo modal
  ex(7, 1, "I–♭VII–IV em Ré", [["D"], ["C"], ["G"], ["D"]], "pop-rock", [60, 120],
    "O C não é do campo de Ré: é emprestado. Som de rock clássico.", { key: "D" }),
  ex(7, 2, "I–IV–iv–I em Sol", [["G"], ["C"], [Cm], ["G"]], "balada", [55, 110],
    "O C vira Cm: o iv menor que dá saudade.", { key: "G" }),
  ex(7, 3, "I–♭VI–♭VII–I em Mi", [["E"], ["C"], ["D"], ["E"]], "colcheias-acento", [60, 120],
    "A cadência épica do rock e do metal.", { key: "E", tone: "drive" }),
  ex(7, 4, "I–♭VII–♭VI–♭VII em Lá", [["A"], ["G"], [F], ["G"]], "pop-rock", [60, 120],
    "Mixolídio e eólio misturados: muito comum no louvor moderno.", { key: "A" }),
]

export const HARMONIA: Track = {
  id: "harmonia",
  section: "progressoes",
  name: "Campo harmônico e tons",
  tagline: "Graus, campo maior e menor, ii–V–I e como tocar em qualquer tom",
  description:
    "As progressões que aparecem em quase toda música, mostradas em graus (I, IV, V, vi…) e tocadas em vários tons. Use o seletor de Tom do player para levar qualquer uma para o tom que quiser.",
  levels: LEVELS,
  progressions: PROGRESSIONS,
}
