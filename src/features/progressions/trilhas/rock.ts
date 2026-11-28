/**
 * Trilha de power chords: do primeiro power chord ao som de metal.
 *
 * Exercícios originais, montados a partir de material didático de rock/metal
 * (Guitar World, Premier Guitar, JustinGuitar): primeiro o formato e as trocas,
 * depois progressões com metrônomo, palm mute com acentos, galope, os intervalos
 * "sombrios" (meio tom e trítono), Drop D e, nos níveis 7 a 10, síncopes,
 * palhetada alternada, acordes cheios e o peso grave. As bandas citadas usam
 * esse tipo de som; os exercícios não são transcrições de músicas.
 */
import { A5, barA, barE, D5, dd, E5, exerciseFactory, r5, r6, type Level, type Track } from "./types"

const LEVELS: Level[] = [
  {
    level: 1,
    stage: "iniciante",
    title: "Power chords soltos",
    goal: "Conhecer o som do power chord usando cordas soltas: só dois dedos e palhetada para baixo.",
    tips: [
      "Toque só as cordas do desenho. Encoste de leve os dedos que sobram nas outras cordas para elas não soarem.",
      "Palhetada sempre para baixo, com o pulso solto.",
      "Primeiro deixe cada acorde soar inteiro; quando a troca sair limpa, passe para mais palhetadas.",
    ],
    styleOf: ["AC/DC", "Guns N' Roses", "Black Sabbath"],
  },
  {
    level: 2,
    stage: "iniciante",
    title: "A forma móvel",
    goal: "Uma forma só que anda pelo braço: dedo 1 na 6ª corda (a raiz) e dedos 3 e 4 duas casas acima, nas cordas 5 e 4.",
    tips: [
      "A nota da 6ª corda dá o nome ao acorde: na casa 3 é G (Sol), na casa 5 é A (Lá).",
      "Para trocar de casa, alivie a pressão e deslize a mão inteira, sem desmontar a forma.",
      "Se o dedo 4 ainda não alcança, toque só as duas cordas graves. Também é power chord.",
    ],
    styleOf: ["Black Sabbath", "Ozzy Osbourne", "Scorpions"],
  },
  {
    level: 3,
    stage: "basico",
    title: "Raiz na 5ª corda",
    goal: "A mesma forma começando na 5ª corda. Combinando as duas, você troca de acorde quase sem mexer a mão.",
    tips: [
      "Com a raiz na 5ª corda, abafe a 6ª encostando a ponta do dedo 1 nela.",
      "Procure o caminho mais curto: muitas vezes o próximo acorde está na mesma casa, uma corda abaixo.",
      "Polegar atrás do braço, mais ou menos na altura do dedo 2.",
    ],
    styleOf: ["Metallica", "Guns N' Roses", "Zakk Wylde"],
  },
  {
    level: 4,
    stage: "basico",
    title: "Mão direita de metal",
    goal: "O peso do metal vem da mão direita: palm mute, palhetada só para baixo e acentos no lugar certo.",
    tips: [
      "Palm mute: apoie a lateral da mão direita nas cordas, bem perto da ponte. Mais perto da ponte, menos abafado.",
      "Movimento curto, vindo do pulso, sempre para baixo.",
      "No acento, levante um pouco a mão: o acorde soa aberto e forte.",
      "Comece devagar. Precisão leva à velocidade; o contrário não acontece.",
    ],
    styleOf: ["Metallica", "Pantera", "Iron Maiden"],
  },
  {
    level: 5,
    stage: "basico",
    title: "Sons sombrios",
    goal: "Os intervalos que dão o clima escuro do metal: acordes a uma casa de distância (meio tom) e o trítono, o \"intervalo do diabo\".",
    tips: [
      "Meio tom é uma casa de distância: o som tenso de E5 para F5.",
      "Trítono são seis casas de distância (E5 para B♭5). Tony Iommi tornou esse som a marca do Black Sabbath.",
      "Deixe os acordes abertos soarem e abafe bem os outros, para o contraste aparecer.",
    ],
    styleOf: ["Black Sabbath", "Metallica", "Pantera"],
  },
  {
    level: 6,
    stage: "intermediario",
    title: "Afinação drop: um dedo só",
    goal: "Nas afinações drop a 6ª corda fica um tom abaixo das outras. O power chord passa a sair com um dedo deitado nas três cordas graves: o som pesado do nu metal. Os exercícios estão em Drop D, mas funcionam em qualquer drop (Drop C, Drop B…).",
    tips: [
      "Em Drop D só a 6ª corda muda, de Mi para Ré. Prefere outro drop? Escolha em Afinação da guitarra: o desenho é o mesmo.",
      "Deite o dedo 1 nas cordas 6, 5 e 4, na mesma casa. A ponta do dedo encosta na 3ª corda e a abafa.",
      "Casa 0 (cordas soltas) é D5, o acorde mais pesado da afinação.",
    ],
    styleOf: ["Linkin Park", "System of a Down", "Slipknot"],
  },
  {
    level: 7,
    stage: "intermediario",
    title: "Pausas e síncopes",
    goal: "O groove nasce do que você não toca: golpes fora do tempo e pausas abafadas de verdade.",
    tips: [
      "Conte em voz alta as colcheias: 1 e 2 e 3 e 4 e. Os golpes caem em lugares fixos dessa contagem.",
      "Nas pausas, encoste a mão direita nas cordas para elas pararem de soar.",
      "A mão direita continua balançando mesmo quando não palheta: é ela que mantém o tempo.",
    ],
    styleOf: ["Pantera", "System of a Down", "Metallica"],
  },
  {
    level: 8,
    stage: "avancado",
    title: "Palhetada alternada",
    goal: "Para baixo e para cima em sequência: o motor das levadas rápidas do thrash e do hard rock.",
    tips: [
      "A palhetada para cima tem de soar tão forte quanto a para baixo.",
      "Movimento pequeno, só do pulso. Quanto menor, mais rápido você consegue ir.",
      "No shuffle, a primeira colcheia é longa e a segunda é curta: \"taaa-ta, taaa-ta\".",
    ],
    styleOf: ["Metallica", "Black Sabbath", "Zakk Wylde"],
  },
  {
    level: 9,
    stage: "avancado",
    title: "Acordes cheios no rock",
    goal: "Misturar power chords com pestanas maiores e menores, como nos refrões e nas baladas de hard rock.",
    tips: [
      "A pestana na forma de Mi é o power chord com mais três dedos: comece montando o power chord e complete.",
      "Se a pestana abafar alguma corda, gire um pouco o dedo 1 para usar a lateral, que é mais dura.",
      "Na balada, deixe cada nota do dedilhado soar até a próxima.",
    ],
    styleOf: ["Guns N' Roses", "Scorpions", "Ozzy Osbourne"],
  },
  {
    level: 10,
    stage: "avancado",
    title: "Peso grave",
    goal: "Ritmos de nu metal e metalcore em afinação drop: galope, síncope, 6/8 e palhetada alternada com um dedo só.",
    tips: [
      "Escritos em Drop D, mas ficam ainda mais pesados em Drop C ou Drop B (escolha em Afinação da guitarra).",
      "Com cordas mais graves, palhete com menos força: a corda frouxa desafina se você bater demais.",
      "No 6/8 conte 1-2-3 4-5-6, com o peso no 1 e no 4.",
    ],
    styleOf: ["Slipknot", "Linkin Park", "System of a Down"],
  },
]

const ex = exerciseFactory("rock", "t", LEVELS)

const PROGRESSIONS = [
  // 1 — power chords soltos
  ex(1, 1, "Primeiro power chord", [[E5], [A5], [E5], [A5]], "acorde", [60, 90],
    "Montar E5 e A5 sem olhar e deixar cada um soar limpo."),
  ex(1, 2, "Três acordes soltos", [[E5], [A5], [D5], [A5]], "seminimas", [60, 100],
    "Incluir o D5 e manter as quatro palhetadas por compasso sem parar na troca."),
  ex(1, 3, "Rock de três acordes", [[A5], [D5], [E5], [E5]], "colcheias", [70, 120],
    "A base do rock'n'roll: Lá, Ré e Mi, em colcheias firmes."),

  // 2 — forma móvel na 6ª corda
  ex(2, 1, "Deslizando a forma", [[r6("G")], [r6("A")], [r6("G")], [r6("A")]], "seminimas", [60, 100],
    "Deslizar da casa 3 para a 5 mantendo os dedos travados na forma."),
  ex(2, 2, "Escada menor", [[E5], [r6("G")], [r6("A")], [r6("G")]], "seminimas", [60, 110],
    "Sair das cordas soltas para a forma móvel: o movimento mais comum do hard rock."),
  ex(2, 3, "Subindo o braço", [[r6("F")], [r6("G")], [r6("A")], [r6("C")]], "colcheias", [60, 110],
    "Saltos maiores (até a casa 8) sem perder o tempo."),
  ex(2, 4, "Rock em Lá", [[r6("A")], [r6("C")], [r6("D")], [r6("C")]], "colcheias", [70, 120],
    "Trabalhar entre as casas 5 e 10, onde mora muito riff de hard rock."),

  // 3 — raiz na 5ª corda
  ex(3, 1, "Cadência do metal", [[E5], [r5("C")], [r5("D")], [E5]], "seminimas", [60, 120],
    "A cadência i–♭VI–♭VII–i, o final mais típico do hard rock e do metal."),
  ex(3, 2, "Sem mudar de casa", [[r6("A")], [r5("D")], [r5("E")], [r5("D")]], "colcheias", [70, 130],
    "Trocar de corda na mesma casa: A5 e D5 ficam ambos na casa 5."),
  ex(3, 3, "Hino do rock", [[E5], [r5("B")], [r5("Cs")], [A5]], "colcheias", [70, 130],
    "A progressão I–V–vi–IV, a mais usada no rock moderno, em power chords."),
  ex(3, 4, "Épico em Ré", [[r5("D")], [r6("Bb")], [r6("C")], [r5("D")]], "colcheias", [70, 130],
    "Alternar raiz na 5ª e na 6ª corda numa cadência menor."),

  // 4 — mão direita de metal
  ex(4, 1, "Chug abafado", [[E5], [E5], [r6("G")], [r6("A")]], "colcheias-pm", [70, 140],
    "Colcheias abafadas e regulares, sem a mão subir nas trocas."),
  ex(4, 2, "Acento e abafado", [[E5], [r5("C")], [r5("D")], [E5]], "acento-pm", [70, 140],
    "Soltar o palm mute só no acento e voltar logo em seguida."),
  ex(4, 3, "Galope", [[E5], [E5], [r5("D")], [r5("C")]], "galope", [60, 120],
    "O ritmo de galope (ta, taca) com palhetada para baixo nas semicolcheias lentas."),
  ex(4, 4, "Acentos na troca", [[E5], [r6("G"), r6("A")], [E5], [r5("D"), r5("C")]], "acento-pm", [70, 140],
    "Cada troca de acorde cai num acento: o riff ganha pontuação."),

  // 5 — sons sombrios
  ex(5, 1, "Meio tom", [[E5], [r6("F")], [E5], [r6("F")]], "colcheias-pm", [70, 140],
    "A tensão de uma casa de distância, abafada e repetitiva."),
  ex(5, 2, "Trítono", [[E5], [r6("Bb")], [E5], [r6("A")]], "acorde", [50, 80],
    "Deixar o trítono soar devagar, no clima do doom."),
  ex(5, 3, "Descida cromática", [[r6("A")], [r6("Gs")], [r6("G")], [r6("Fs")]], "colcheias-pm", [70, 140],
    "Descer casa por casa sem soltar a forma."),
  ex(5, 4, "Escuridão", [[E5], [r6("G"), r6("Bb")], [r6("A")], [r6("G"), r6("F")]], "acento-pm", [60, 120],
    "Juntar meio tom e trítono num riff com acentos."),

  // 6 — Drop D
  ex(6, 1, "Um dedo só", [[dd("D")], [dd("F")], [dd("G")], [dd("D")]], "seminimas", [60, 110],
    "Trocar de casa com um dedo deitado, sem deixar a 3ª corda soar.", { tuning: "drop-d" }),
  ex(6, 2, "Meio tom pesado", [[dd("D")], [dd("F")], [dd("Eb")], [dd("D")]], "colcheias-pm", [70, 140],
    "Chug em Drop D com o meio tom de E♭5 para D5.", { tuning: "drop-d" }),
  ex(6, 3, "Escada de um dedo", [[dd("D")], [dd("E")], [dd("F")], [dd("G")]], "colcheias", [70, 140],
    "Subir casa a casa com o dedo deitado, em colcheias.", { tuning: "drop-d" }),
  ex(6, 4, "Nu metal", [[dd("D")], [dd("D")], [dd("F"), dd("G")], [dd("Eb"), dd("D")]], "chug-pausa", [70, 130],
    "O ritmo sincopado do nu metal: abafados, pausas e um acorde aberto.", { tuning: "drop-d" }),

  // 7 — pausas e síncopes
  ex(7, 1, "Síncope 3 + 3 + 2", [[E5], [E5], [r6("G"), r6("A")], [E5]], "sincope-332", [70, 130],
    "Contar as colcheias (1 e 2 e 3 e 4 e) e acertar os três golpes: no 1, no \"e\" do 2 e no 4."),
  ex(7, 2, "Chug e respiro", [[E5], [r5("C")], [E5], [r5("D")]], "chug-pausa", [70, 140],
    "As pausas fazem parte do riff: abafe de verdade e volte no tempo certo."),
  ex(7, 3, "Caixa no 2 e no 4", [[r6("A")], [r6("A")], [r6("F")], [r6("G")]], "rock-24", [80, 150],
    "Abrir o acorde exatamente onde a caixa da bateria bate: nos tempos 2 e 4."),
  ex(7, 4, "Riff com síncope", [[E5], [r6("G"), r6("A")], [E5], [r6("Bb"), r6("A")]], "sincope-332", [70, 130],
    "Juntar síncope com o trítono: o groove pesado do Pantera."),

  // 8 — palhetada alternada
  ex(8, 1, "Alternada devagar", [[E5], [E5], [r5("C")], [r5("D")]], "thrash", [50, 100],
    "Para baixo e para cima sem parar, todas abafadas e com o mesmo volume."),
  ex(8, 2, "Shuffle pesado", [[E5], [E5], [r6("G")], [r6("A")]], "shuffle-pm", [70, 140],
    "Colcheias balançadas (longa-curta), como no boogie do hard rock."),
  ex(8, 3, "Meio tom em semicolcheias", [[E5], [r6("F")], [E5], [r6("F")]], "thrash", [60, 130],
    "Manter a mão direita constante enquanto a esquerda troca uma casa."),
  ex(8, 4, "Metralhadora", [[E5], [r6("G")], [r6("F")], [r5("D"), r5("C")]], "thrash", [70, 160],
    "Velocidade com controle: só suba o BPM quando os 16 golpes saírem iguais."),

  // 9 — acordes cheios no rock
  ex(9, 1, "Do power chord à pestana", [[r6("G")], [barE("G")], [r6("A")], [barE("A")]], "colcheias", [60, 110],
    "Ouvir a diferença: o power chord é neutro, a pestana diz se é maior ou menor."),
  ex(9, 2, "Hard rock em Lá", [[barE("A")], [barE("G")], [barA("D")], [barE("A")]], "rock-24", [70, 130],
    "Pestanas na forma de Mi e de Lá, com acento no 2 e no 4.", { key: "A" }),
  ex(9, 3, "Menor épico", [[barE("A", "m")], [barE("F")], [barA("C")], [barE("G")]], "colcheias", [60, 120],
    "A progressão i–♭VI–♭III–♭VII com acordes cheios: o som dos refrões de arena.", { key: "Am" }),
  ex(9, 4, "Balada de arena", [["Em"], ["C"], ["G"], ["D"]], "dedilhado-44", [60, 90],
    "Dedilhado limpo nas estrofes, como nas baladas de hard rock.", { key: "Em" }),

  // 10 — peso grave
  ex(10, 1, "Galope em Drop", [[dd("D")], [dd("D")], [dd("F")], [dd("E")]], "galope", [60, 120],
    "O galope com o dedo deitado: precisão nas semicolcheias.", { tuning: "drop-d" }),
  ex(10, 2, "Nu metal sincopado", [[dd("D")], [dd("F")], [dd("D")], [dd("G"), dd("F")]], "sincope-332", [70, 130],
    "Golpes deslocados e pesados, com tudo muito abafado entre eles.", { tuning: "drop-d" }),
  ex(10, 3, "Peso em 6/8", [[dd("D")], [dd("D")], [dd("F")], [dd("Eb")]], "rock-68", [50, 90],
    "O balanço em 6/8: acorde aberto no 1 e no 4, abafados no meio.", { tuning: "drop-d" }),
  ex(10, 4, "Thrash em Drop", [[dd("D")], [dd("F")], [dd("G")], [dd("F")]], "thrash", [70, 150],
    "Palhetada alternada com o dedo deitado: velocidade sem perder o peso.", { tuning: "drop-d" }),
]

export const ROCK: Track = {
  id: "rock",
  section: "progressoes",
  name: "Rock e metal",
  tagline: "Power chords, palm mute, galope, Drop D",
  description:
    "Do primeiro power chord ao som pesado do metal, em dez níveis. Faça na ordem e só avance quando o exercício sair limpo na meta de BPM.",
  levels: LEVELS,
  progressions: PROGRESSIONS,
}
