/**
 * Levadas (padrões de mão direita) e compassos.
 *
 * Cada levada divide o compasso em `tempos × subdivision` passos:
 *   "x" = palhetada para baixo, acorde soando aberto
 *   "X" = para baixo com acento (mais forte)
 *   "u" = palhetada para cima (cordas mais agudas do acorde)
 *   "m" = para baixo com palm mute (abafado, o "chug")
 *   "n" = para cima com palm mute
 *   "k" = abafado percussivo ("chuck"): a mão esquerda alivia e a palhetada só faz "tchk"
 *   "b" = só o baixo (a nota mais grave do acorde)
 *   "1" "2" "3" = dedilhado: a 1ª, 2ª ou 3ª corda (as mais agudas)
 *   "p" = pinça: as três cordas agudas juntas (dedos i-m-a, bossa e MPB)
 *   "P" = pinça com baixo: polegar no baixo e as três agudas juntas
 *   "-" = não palhetar (o som anterior continua ou já morreu)
 *
 * A levada "acorde" é especial: uma palhetada em cada troca de acorde, em
 * qualquer compasso.
 */
import type { Subdivision } from "@/stores/settings"

import type { ChordEvent } from "./timeline"

export type Step = "x" | "X" | "u" | "m" | "n" | "k" | "b" | "1" | "2" | "3" | "p" | "P" | "-"

export const STEP_VALUES: readonly Step[] = ["x", "X", "u", "m", "n", "k", "b", "1", "2", "3", "p", "P", "-"]

export type Meter = "4/4" | "3/4" | "6/8"

export const METERS: Record<Meter, { beatsPerBar: number; accents: (0 | 1 | 2)[]; label: string; hint: string }> = {
  "4/4": { beatsPerBar: 4, accents: [2, 0, 0, 0], label: "4/4", hint: "quatro tempos por compasso" },
  "3/4": { beatsPerBar: 3, accents: [2, 0, 0], label: "3/4", hint: "três tempos, o ritmo de valsa" },
  // 6/8 contado em dois tempos (semínima pontuada), cada um com três colcheias
  "6/8": { beatsPerBar: 2, accents: [2, 1], label: "6/8", hint: "dois tempos de três colcheias (1-2-3 4-5-6)" },
}

export const METER_ORDER: Meter[] = ["4/4", "3/4", "6/8"]

export type PatternId =
  // 4/4 — rock e metal
  | "acorde"
  | "seminimas"
  | "colcheias"
  | "colcheias-pm"
  | "acento-pm"
  | "galope"
  | "chug-pausa"
  | "rock-24"
  | "thrash"
  | "sincope-332"
  | "shuffle-pm"
  // 4/4 — violão, pop, louvor
  | "alternada"
  | "balada"
  | "pop-rock"
  | "pop-chuck"
  | "folk-16"
  | "contratempo"
  | "funk-16"
  | "shuffle"
  | "marcha"
  | "marcha-colcheias"
  | "dedilhado-lento"
  | "dedilhado-44"
  // 4/4 — escada da mão direita (do pulso às semicolcheias)
  | "seminimas-troca"
  | "minimas"
  | "colcheias-acento"
  | "pendulo"
  | "alternada-acento"
  | "sobe-1"
  | "sobe-3"
  | "sobe-4"
  | "falta-1"
  | "falta-2"
  | "chuck-2"
  | "semi-seminimas"
  | "semi-colcheias"
  | "semi-todas"
  | "semi-sem-baixo"
  | "semi-mista"
  | "sincope-pendulo"
  | "sincope-subidas"
  | "antecipa"
  | "contratempo-final"
  // 4/4 — ritmos brasileiros e reggae
  | "baiao"
  | "xote"
  | "samba"
  | "pagode"
  | "bossa"
  | "mpb"
  | "sertanejo"
  | "reggae"
  | "reggae-duplo"
  // 3/4
  | "seminimas-34"
  | "valsa"
  | "valsa-colcheias"
  | "dedilhado-34"
  | "guarania"
  // 6/8
  | "pulso-68"
  | "balada-68"
  | "rock-68"
  | "dedilhado-68"

export type Pattern = {
  id: PatternId
  name: string
  description: string
  /** compasso da levada; ausente na "acorde", que serve em qualquer compasso */
  meter?: Meter
  subdivision: Subdivision
  /** passos do compasso; vazio na levada "acorde" (calculada a partir das trocas) */
  steps: Step[]
  /**
   * a mão direita balança sem parar (↓ no tempo, ↑ no contratempo): nas pausas
   * aparece a seta-fantasma do movimento. Padrão: levadas que têm palhetada para cima.
   */
  pendulum: boolean
}

const repeat = (cell: Step[], times: number) => Array.from({ length: times }, () => cell).flat()
const s = (text: string) => text.split(" ") as Step[]

const p = (
  id: PatternId,
  name: string,
  meter: Meter | undefined,
  subdivision: Subdivision,
  steps: Step[],
  description: string,
  pendulum = steps.some((st) => st === "u" || st === "n")
): Pattern => ({ id, name, meter, subdivision, steps, description, pendulum })

export const PATTERNS: Record<PatternId, Pattern> = {
  acorde: p("acorde", "Uma por acorde", undefined, 1, [], "Uma palhetada para baixo em cada troca. Deixe o acorde soar."),
  seminimas: p("seminimas", "Semínimas", "4/4", 1, repeat(["x"], 4), "Uma palhetada para baixo em cada tempo: quatro por compasso."),
  colcheias: p("colcheias", "Colcheias", "4/4", 2, repeat(["x"], 8), "Duas palhetadas para baixo por tempo: oito por compasso."),
  "colcheias-pm": p(
    "colcheias-pm",
    "Colcheias abafadas",
    "4/4",
    2,
    repeat(["m"], 8),
    "Oito palhetadas para baixo com palm mute: o chug do metal."
  ),
  "acento-pm": p(
    "acento-pm",
    "Acento e abafado",
    "4/4",
    2,
    repeat(["x", "m", "m", "m"], 2),
    "Um acorde aberto e três abafados, duas vezes por compasso."
  ),
  galope: p(
    "galope",
    "Galope",
    "4/4",
    4,
    repeat(["m", "-", "m", "m"], 4),
    "Em cada tempo, uma colcheia e duas semicolcheias abafadas (ta, taca)."
  ),
  "chug-pausa": p(
    "chug-pausa",
    "Chug sincopado",
    "4/4",
    2,
    s("m m - m m - x -"),
    "Dois abafados, pausa, dois abafados, pausa e um acorde aberto."
  ),
  "rock-24": p(
    "rock-24",
    "Rock com acento no 2 e 4",
    "4/4",
    2,
    s("m m x m m m x m"),
    "Colcheias abafadas e o acorde aberto nos tempos 2 e 4, junto com a caixa da bateria."
  ),
  thrash: p(
    "thrash",
    "Semicolcheias alternadas",
    "4/4",
    4,
    repeat(["m", "n"], 8),
    "Dezesseis abafados por compasso, alternando para baixo e para cima: a base do thrash."
  ),
  "sincope-332": p(
    "sincope-332",
    "Síncope 3 + 3 + 2",
    "4/4",
    2,
    s("x - - x - - x -"),
    "Três acentos que dividem o compasso em 3 + 3 + 2 colcheias. Muito usado no rock e no pop."
  ),
  "shuffle-pm": p(
    "shuffle-pm",
    "Shuffle abafado",
    "4/4",
    3,
    repeat(["m", "-", "m"], 4),
    "Colcheias \"balançadas\" (longa-curta) com palm mute: o boogie do hard rock."
  ),

  alternada: p(
    "alternada",
    "Colcheias alternadas",
    "4/4",
    2,
    repeat(["x", "u"], 4),
    "Para baixo no tempo, para cima no contratempo. A mão nunca para de balançar."
  ),
  balada: p(
    "balada",
    "Balada",
    "4/4",
    2,
    s("x - x u x - x u"),
    "Baixo, baixo-cima, baixo, baixo-cima: a levada básica de violão."
  ),
  "pop-rock": p(
    "pop-rock",
    "Pop-rock",
    "4/4",
    2,
    s("x - x u - u x u"),
    "Baixo, baixo-cima, cima-baixo-cima. A levada mais usada no pop, no rock e no louvor."
  ),
  "pop-chuck": p(
    "pop-chuck",
    "Pop com abafado",
    "4/4",
    2,
    s("x - k u - u k u"),
    "A levada pop-rock com um abafado percussivo (✕) nos tempos 2 e 4, no lugar da caixa."
  ),
  "folk-16": p(
    "folk-16",
    "Folk em semicolcheias",
    "4/4",
    4,
    repeat(["x", "-", "x", "u"], 4),
    "Em cada tempo: baixo, baixo-cima. Movimento contínuo, mais rápido."
  ),
  contratempo: p(
    "contratempo",
    "Contratempo",
    "4/4",
    2,
    repeat(["-", "u"], 4),
    "Só para cima, no contratempo (o \"e\" de cada tempo). A base do ska e do reggae."
  ),
  "funk-16": p(
    "funk-16",
    "Funk",
    "4/4",
    4,
    s("x u k u - u k u x u k u - u k u"),
    "Semicolcheias com abafados percussivos: a mão não para, o acorde só soa em alguns passos."
  ),
  shuffle: p(
    "shuffle",
    "Shuffle",
    "4/4",
    3,
    repeat(["x", "-", "u"], 4),
    "Baixo-cima balançado (longo-curto), como no blues e no rock antigo."
  ),
  marcha: p("marcha", "Marcha", "4/4", 1, s("b x b x"), "Baixo e acorde alternados, como nos hinos tocados em marcha."),
  "marcha-colcheias": p(
    "marcha-colcheias",
    "Marcha com colcheias",
    "4/4",
    2,
    s("b - x u b - x u"),
    "Baixo no tempo 1 e 3, acorde baixo-cima no 2 e 4."
  ),
  "dedilhado-lento": p(
    "dedilhado-lento",
    "Dedilhado simples",
    "4/4",
    1,
    s("b 3 2 1"),
    "Baixo e depois as três cordas agudas, uma por tempo. Deixe tudo soar."
  ),
  "dedilhado-44": p(
    "dedilhado-44",
    "Dedilhado em colcheias",
    "4/4",
    2,
    s("b 3 2 3 1 3 2 3"),
    "Baixo e as três cordas agudas em colcheias, indo e voltando: o arpejo das baladas."
  ),
  // ---- escada da mão direita
  "seminimas-troca": p(
    "seminimas-troca",
    "Três e troca",
    "4/4",
    1,
    s("x x x -"),
    "Três palhetadas para baixo e o 4º tempo livre: é a hora de a mão esquerda trocar de acorde."
  ),
  minimas: p("minimas", "Duas por compasso", "4/4", 1, s("x - x -"), "Uma palhetada no 1 e outra no 3. Deixe o acorde soar."),
  "colcheias-acento": p(
    "colcheias-acento",
    "Colcheias com acento",
    "4/4",
    2,
    s("x x X x x x X x"),
    "Oito para baixo, mais fortes no 2 e no 4 (onde a bateria bate a caixa)."
  ),
  pendulo: p(
    "pendulo",
    "Pêndulo",
    "4/4",
    2,
    s("x - x - x - x -"),
    "Toque só para baixo, mas a mão sobe no ar entre um tempo e outro. Siga as setas apagadas.",
    true
  ),
  "alternada-acento": p(
    "alternada-acento",
    "Alternada com acento",
    "4/4",
    2,
    s("x u X u x u X u"),
    "Baixo-cima o tempo todo, com o acento no 2 e no 4."
  ),
  "sobe-1": p(
    "sobe-1",
    "Uma subida",
    "4/4",
    2,
    s("x - x - x - x u"),
    "Para baixo nos quatro tempos e uma subida só no fim, que puxa o compasso seguinte."
  ),
  "sobe-3": p("sobe-3", "Três subidas", "4/4", 2, s("x - x u x u x u"), "Baixo, depois baixo-cima três vezes."),
  "sobe-4": p("sobe-4", "Subida que some", "4/4", 2, s("x u x u x - x u"), "Baixo-cima o tempo todo, menos no contratempo do 3."),
  "falta-1": p(
    "falta-1",
    "A batida que falta",
    "4/4",
    2,
    s("x - x u - u x -"),
    "No tempo 3 a mão desce no ar, sem tocar, e toca na subida. É o segredo da levada pop."
  ),
  "falta-2": p("falta-2", "Duas que faltam", "4/4", 2, s("x - - u - u x u"), "A mão passa no ar no 2 e no 3; só as subidas soam ali."),
  "chuck-2": p(
    "chuck-2",
    "Um abafado",
    "4/4",
    2,
    s("x - k u x - x u"),
    "Um abafado percussivo (✕) só no tempo 2. Depois ele entra também no 4."
  ),
  "semi-seminimas": p(
    "semi-seminimas",
    "16 passos: só os tempos",
    "4/4",
    4,
    repeat(s("x - - -"), 4),
    "A mão em semicolcheias (baixo-cima-baixo-cima por tempo), tocando só no tempo.",
    true
  ),
  "semi-colcheias": p(
    "semi-colcheias",
    "16 passos: colcheias",
    "4/4",
    4,
    repeat(s("x - x -"), 4),
    "A mão em semicolcheias, tocando só nas descidas: o dobro de movimento, a mesma calma.",
    true
  ),
  "semi-todas": p(
    "semi-todas",
    "Semicolcheias cheias",
    "4/4",
    4,
    repeat(s("x u x u"), 4),
    "Dezesseis palhetadas alternadas por compasso. Mão leve e pulso solto."
  ),
  "semi-sem-baixo": p(
    "semi-sem-baixo",
    "Galope de violão",
    "4/4",
    4,
    repeat(s("x u - u"), 4),
    "Em cada tempo: baixo-cima, pula a descida, cima. O balanço do pop-rock acústico."
  ),
  "semi-mista": p(
    "semi-mista",
    "Semicolcheias misturadas",
    "4/4",
    4,
    s("x - x u x u - u x - x u x u - u"),
    "Junta as células: baixo, baixo-cima, baixo-cima, cima… A mão não para nunca."
  ),
  "sincope-pendulo": p(
    "sincope-pendulo",
    "3 + 3 + 2 no pêndulo",
    "4/4",
    2,
    s("x - - u - - x -"),
    "A síncope 3 + 3 + 2 com a mão balançando: o segundo golpe sai na subida."
  ),
  "sincope-subidas": p(
    "sincope-subidas",
    "Síncope com subidas",
    "4/4",
    2,
    s("x - - u - u x u"),
    "A síncope 3 + 3 + 2 preenchida com subidas. Muito usada no pop e no louvor."
  ),
  antecipa: p("antecipa", "Começa na subida", "4/4", 2, s("- u x u - u x u"), "O tempo 1 e o 3 passam no ar; o compasso começa na subida."),
  "contratempo-final": p(
    "contratempo-final",
    "Contratempo e fecho",
    "4/4",
    2,
    s("- u - u - u x u"),
    "Três subidas no contratempo e um baixo-cima para fechar o compasso."
  ),

  // ---- Brasil e reggae
  baiao: p(
    "baiao",
    "Baião",
    "4/4",
    4,
    s("x - - u - u x - x - - u - u x -"),
    "A célula do baião (3 + 3 + 2 em semicolcheias), duas vezes por compasso."
  ),
  xote: p(
    "xote",
    "Xote",
    "4/4",
    4,
    s("b - - u x - x - b - - u x - x -"),
    "Baixo no 1 e no 3, acorde arrastado no meio: o balanço do forró pé-de-serra."
  ),
  samba: p(
    "samba",
    "Samba de violão",
    "4/4",
    4,
    s("b - p - b p - p b - p - b p - p"),
    "Polegar no baixo em todo tempo; os dedos beliscam as agudas no contratempo (p)."
  ),
  pagode: p(
    "pagode",
    "Pagode",
    "4/4",
    4,
    s("x - k u - u k - x - k u - u k u"),
    "Semicolcheias com abafados: o \"tcha-ca\" do cavaco passado para a guitarra."
  ),
  bossa: p(
    "bossa",
    "Bossa nova",
    "4/4",
    2,
    s("P - b p b p b -"),
    "Polegar marcando o baixo e os dedos sincopados nas agudas. Toque leve, sem palheta."
  ),
  mpb: p("mpb", "Balada MPB", "4/4", 2, s("P - 3 2 b 2 p -"), "Baixo e agudas juntos, arpejo e uma pinça no fim do compasso."),
  sertanejo: p("sertanejo", "Sertanejo", "4/4", 2, s("b - x u x - x u"), "Baixo no 1 e o acorde em baixo-cima: a levada do sertanejo."),
  reggae: p(
    "reggae",
    "Reggae",
    "4/4",
    2,
    s("- - k - - - k -"),
    "Acorde curto e abafado só no 2 e no 4 (o \"skank\"). A mão esquerda alivia logo depois."
  ),
  "reggae-duplo": p(
    "reggae-duplo",
    "Reggae duplo",
    "4/4",
    4,
    s("- - - - k - k - - - - - k - k -"),
    "Dois golpes curtos no 2 e no 4: o reggae mais moderno."
  ),

  "seminimas-34": p("seminimas-34", "Três para baixo", "3/4", 1, repeat(["x"], 3), "Uma palhetada para baixo em cada um dos três tempos."),
  valsa: p("valsa", "Valsa", "3/4", 1, s("b x x"), "Baixo no tempo 1 e o acorde no 2 e no 3: tum, tá, tá."),
  "valsa-colcheias": p(
    "valsa-colcheias",
    "Valsa com colcheias",
    "3/4",
    2,
    s("x - x u x u"),
    "Baixo, baixo-cima, baixo-cima, em três tempos."
  ),
  "dedilhado-34": p(
    "dedilhado-34",
    "Dedilhado em 3/4",
    "3/4",
    2,
    s("b 3 2 1 2 3"),
    "Baixo e as três cordas agudas, subindo e descendo em seis colcheias."
  ),
  guarania: p(
    "guarania",
    "Guarânia",
    "3/4",
    2,
    s("b - x u - u"),
    "Baixo no 1, acorde no 2 e as subidas arrastadas: o balanço da guarânia e do sertanejo raiz."
  ),

  "pulso-68": p("pulso-68", "6/8 em dois", "6/8", 3, s("x - - x - -"), "Duas palhetadas por compasso, no 1 e no 4. Conte 1-2-3 4-5-6."),
  "balada-68": p(
    "balada-68",
    "Balada 6/8",
    "6/8",
    3,
    s("x - u x - u"),
    "Baixo no 1 e no 4, cima no 3 e no 6. O balanço das baladas e de muitos hinos."
  ),
  "rock-68": p(
    "rock-68",
    "Rock 6/8",
    "6/8",
    3,
    s("x m m x m m"),
    "Acorde aberto no 1 e no 4, abafados no meio. Pesado e com balanço."
  ),
  "dedilhado-68": p(
    "dedilhado-68",
    "Dedilhado 6/8",
    "6/8",
    3,
    s("b 3 2 1 2 3"),
    "Baixo e as três cordas agudas em cada metade do compasso."
  ),
}

export const PATTERN_ORDER = Object.keys(PATTERNS) as PatternId[]

export function getPattern(id: string): Pattern {
  return PATTERNS[id as PatternId] ?? PATTERNS.acorde
}

/** Levadas que servem para um compasso (a "acorde" serve para todos). */
export function patternsForMeter(meter: Meter): Pattern[] {
  return PATTERN_ORDER.map((id) => PATTERNS[id]).filter((pt) => pt.meter === undefined || pt.meter === meter)
}

/** Compasso efetivo: o da levada, ou o da progressão quando a levada serve para qualquer um. */
export function meterOf(progression: { patternId: string; meter?: Meter }): Meter {
  return getPattern(progression.patternId).meter ?? progression.meter ?? "4/4"
}

/**
 * Passos de um compasso específico. Na levada "acorde", palheta só onde
 * um acorde começa (depende de quantos acordes o compasso tem).
 */
export function measureSteps(pattern: Pattern, measureEvents: ChordEvent[], beatsPerMeasure = 4): Step[] {
  if (pattern.id !== "acorde") return pattern.steps
  const steps: Step[] = Array.from({ length: beatsPerMeasure }, () => "-")
  const first = measureEvents[0]?.startBeat ?? 0
  for (const e of measureEvents) steps[e.startBeat - first] = "x"
  return steps
}

/** Índice do passo dentro do compasso para um tick do metrônomo. */
export function stepIndexAt(absoluteBeat: number, sub: number, subdivision: number, beatsPerMeasure = 4): number {
  const beatInMeasure = ((absoluteBeat % beatsPerMeasure) + beatsPerMeasure) % beatsPerMeasure
  return beatInMeasure * subdivision + sub
}

export const isPick = (step: Step) => step === "b" || step === "1" || step === "2" || step === "3"

/**
 * Para onde a mão direita vai num passo, no movimento de pêndulo:
 * colcheias e semicolcheias alternam ↓ (passo par) e ↑ (passo ímpar);
 * em tercinas (shuffle, 6/8) desce no 1º e sobe no 3º. null = sem movimento definido.
 */
export function handMotion(index: number, subdivision: number): "down" | "up" | null {
  if (subdivision === 2 || subdivision === 4) return index % 2 === 0 ? "down" : "up"
  if (subdivision === 3) {
    const i = index % 3
    return i === 0 ? "down" : i === 2 ? "up" : null
  }
  return "down"
}
