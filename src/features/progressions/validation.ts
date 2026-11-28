/**
 * Validação do arquivo `dados/minhas-progressoes.json`.
 *
 * Sem imports de propósito: é usada tanto no navegador quanto pelo plugin do
 * Vite que grava o arquivo (server/dados-plugin.ts).
 */

export type StoredProgression = {
  id: string
  title: string
  tuning: "padrao" | "drop-d"
  measures: string[][]
  patternId: string
  bpm: { start: number; goal: number }
  /** compasso (só usado com a levada "uma por acorde"); ausente = 4/4 */
  meter?: "4/4" | "3/4" | "6/8"
  /** timbre; ausente = automático (power chords com distorção) */
  tone?: "limpo" | "drive"
}

export const LIMITS = {
  progressions: 500,
  title: 80,
  measures: 64,
  chordsPerMeasure: 4,
  bpmMin: 30,
  bpmMax: 250,
} as const

const ID_RE = /^minha-[a-z0-9-]{1,40}$/
const CHORD_RE = /^[A-Za-z0-9#/-]{1,30}$/
const METERS = ["4/4", "3/4", "6/8"] as const
const TONES = ["limpo", "drive"] as const
const PATTERN_RE = /^[a-z-]{1,30}$/

function fail(message: string): never {
  throw new Error(message)
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

function bpmValue(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < LIMITS.bpmMin || v > LIMITS.bpmMax) {
    fail(`${field} deve ser um número inteiro entre ${LIMITS.bpmMin} e ${LIMITS.bpmMax}.`)
  }
  return v
}

export function parseStoredProgression(raw: unknown, index = 0): StoredProgression {
  const where = `Progressão ${index + 1}`
  if (!isObject(raw)) fail(`${where}: formato inválido.`)

  const { id, title, tuning, measures, patternId, bpm, meter, tone } = raw
  if (typeof id !== "string" || !ID_RE.test(id)) fail(`${where}: id inválido.`)
  if (typeof title !== "string" || !title.trim() || title.length > LIMITS.title) {
    fail(`${where}: o nome é obrigatório e pode ter até ${LIMITS.title} letras.`)
  }
  if (tuning !== "padrao" && tuning !== "drop-d") fail(`${where}: afinação inválida.`)
  if (typeof patternId !== "string" || !PATTERN_RE.test(patternId)) fail(`${where}: levada inválida.`)
  if (!Array.isArray(measures) || measures.length === 0 || measures.length > LIMITS.measures) {
    fail(`${where}: precisa ter de 1 a ${LIMITS.measures} compassos.`)
  }
  const cleanMeasures = measures.map((m, i) => {
    if (!Array.isArray(m) || m.length === 0 || m.length > LIMITS.chordsPerMeasure) {
      fail(`${where}, compasso ${i + 1}: precisa ter de 1 a ${LIMITS.chordsPerMeasure} acordes.`)
    }
    return m.map((c) => {
      if (typeof c !== "string" || !CHORD_RE.test(c)) fail(`${where}, compasso ${i + 1}: acorde inválido.`)
      return c
    })
  })
  if (!isObject(bpm)) fail(`${where}: BPM inválido.`)
  const start = bpmValue(bpm.start, "O BPM inicial")
  const goal = bpmValue(bpm.goal, "A meta de BPM")
  if (start > goal) fail(`${where}: o BPM inicial não pode ser maior que a meta.`)

  if (meter !== undefined && !METERS.includes(meter as (typeof METERS)[number])) fail(`${where}: compasso inválido.`)
  if (tone !== undefined && !TONES.includes(tone as (typeof TONES)[number])) fail(`${where}: timbre inválido.`)

  const result: StoredProgression = { id, title: title.trim(), tuning, measures: cleanMeasures, patternId, bpm: { start, goal } }
  if (meter !== undefined) result.meter = meter as StoredProgression["meter"]
  if (tone !== undefined) result.tone = tone as StoredProgression["tone"]
  return result
}

export function parseStoredProgressions(data: unknown): StoredProgression[] {
  if (!Array.isArray(data)) fail("O arquivo deve conter uma lista de progressões.")
  if (data.length > LIMITS.progressions) fail(`No máximo ${LIMITS.progressions} progressões.`)
  const list = data.map((p, i) => parseStoredProgression(p, i))
  const ids = new Set(list.map((p) => p.id))
  if (ids.size !== list.length) fail("Há progressões com o mesmo id.")
  return list
}
