/**
 * Afinações para guitarra de 6 cordas, com a oitava de cada corda.
 * Ordem das cordas: da 6ª (mais grave) para a 1ª (mais aguda).
 */

/**
 * Afinações em que as progressões podem ser praticadas. Dentro de uma família
 * todas as cordas mudam juntas, então o desenho dos acordes é o mesmo:
 *  - "padrao": E A D G B E e versões mais graves (meio tom abaixo…)
 *  - "drop":   Drop D e versões mais graves (Drop C♯, Drop C…)
 * `shift` = semitons em relação à referência da família (Padrão ou Drop D).
 */
export type PracticeInfo = { family: "padrao" | "drop"; shift: number }

export type Tuning = {
  id: string
  name: string
  group: "popular" | "outras"
  strings: [string, string, string, string, string, string]
  practice?: PracticeInfo
}

const P = (shift: number): PracticeInfo => ({ family: "padrao", shift })
const D = (shift: number): PracticeInfo => ({ family: "drop", shift })

export const TUNINGS: Tuning[] = [
  // Populares
  { id: "padrao", name: "Padrão", group: "popular", strings: ["E2", "A2", "D3", "G3", "B3", "E4"], practice: P(0) },
  { id: "meio-tom-abaixo", name: "Meio tom abaixo", group: "popular", strings: ["Eb2", "Ab2", "Db3", "Gb3", "Bb3", "Eb4"], practice: P(-1) },
  { id: "drop-d", name: "Drop D", group: "popular", strings: ["D2", "A2", "D3", "G3", "B3", "E4"], practice: D(0) },
  { id: "drop-c", name: "Drop C", group: "popular", strings: ["C2", "G2", "C3", "F3", "A3", "D4"], practice: D(-2) },
  { id: "drop-c-sustenido", name: "Drop C♯", group: "popular", strings: ["C#2", "G#2", "C#3", "F#3", "A#3", "D#4"], practice: D(-1) },
  { id: "open-g", name: "Open G", group: "popular", strings: ["D2", "G2", "D3", "G3", "B3", "D4"] },
  { id: "dadgad", name: "DADGAD", group: "popular", strings: ["D2", "A2", "D3", "G3", "A3", "D4"] },
  { id: "facgce", name: "FACGCE", group: "popular", strings: ["F2", "A2", "C3", "G3", "C4", "E4"] },

  // Outras
  { id: "tom-abaixo", name: "Um tom abaixo", group: "outras", strings: ["D2", "G2", "C3", "F3", "A3", "D4"], practice: P(-2) },
  { id: "c-sustenido-padrao", name: "C♯ padrão", group: "outras", strings: ["C#2", "F#2", "B2", "E3", "G#3", "C#4"], practice: P(-3) },
  { id: "double-drop-d", name: "Double Drop D", group: "outras", strings: ["D2", "A2", "D3", "G3", "B3", "D4"] },
  { id: "drop-b", name: "Drop B", group: "outras", strings: ["B1", "F#2", "B2", "E3", "G#3", "C#4"], practice: D(-3) },
  { id: "drop-a-sustenido", name: "Drop A♯", group: "outras", strings: ["A#1", "F2", "A#2", "D#3", "G3", "C4"], practice: D(-4) },
  { id: "drop-a", name: "Drop A", group: "outras", strings: ["A1", "E2", "A2", "D3", "F#3", "B3"], practice: D(-5) },
  { id: "drop-g-sustenido", name: "Drop G♯", group: "outras", strings: ["G#1", "D#2", "G#2", "C#3", "F3", "A#3"] },
  { id: "drop-g", name: "Drop G", group: "outras", strings: ["G1", "D2", "G2", "C3", "E3", "A3"] },
  { id: "drop-f-sustenido", name: "Drop F♯", group: "outras", strings: ["F#1", "C#2", "F#2", "B2", "D#3", "G#3"] },
  { id: "si-padrao", name: "Si padrão", group: "outras", strings: ["B1", "E2", "A2", "D3", "F#3", "B3"], practice: P(-5) },
  { id: "padrao-em-c", name: "Padrão em Dó", group: "outras", strings: ["C2", "F2", "Bb2", "Eb3", "G3", "C4"], practice: P(-4) },
  { id: "open-d", name: "Open D", group: "outras", strings: ["D2", "A2", "D3", "F#3", "A3", "D4"] },
  { id: "open-c", name: "Open C", group: "outras", strings: ["C2", "G2", "C3", "G3", "C4", "E4"] },
  { id: "open-e", name: "Open E", group: "outras", strings: ["E2", "B2", "E3", "G#3", "B3", "E4"] },
  { id: "open-a", name: "Open A", group: "outras", strings: ["E2", "A2", "E3", "A3", "C#4", "E4"] },
  { id: "open-b", name: "Si aberto (Open B)", group: "outras", strings: ["B1", "F#2", "B2", "F#3", "B3", "D#4"] },
  { id: "open-em", name: "Open Em", group: "outras", strings: ["E2", "B2", "E3", "G3", "B3", "E4"] },
  { id: "open-dm", name: "Open Dm", group: "outras", strings: ["D2", "A2", "D3", "F3", "A3", "D4"] },
  { id: "open-am", name: "Open Am", group: "outras", strings: ["E2", "A2", "E3", "A3", "C4", "E4"] },
  { id: "quartas-justas", name: "Quartas justas", group: "outras", strings: ["E2", "A2", "D3", "G3", "C4", "F4"] },
  { id: "nashville", name: "Nashville", group: "outras", strings: ["E3", "A3", "D4", "G4", "B3", "E4"] },
]

export const DEFAULT_TUNING_ID = "padrao"

/** Afinações de prática, ordenadas: família padrão (do mais agudo ao mais grave) e depois os drops. */
export const PRACTICE_TUNINGS: Tuning[] = TUNINGS.filter((t) => t.practice).sort(
  (a, b) =>
    (a.practice!.family === b.practice!.family ? 0 : a.practice!.family === "padrao" ? -1 : 1) ||
    b.practice!.shift - a.practice!.shift
)

export function getTuning(id: string): Tuning {
  return TUNINGS.find((t) => t.id === id) ?? TUNINGS[0]
}
