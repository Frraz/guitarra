/**
 * Tap tempo: média dos intervalos entre os últimos toques.
 * Uma pausa maior que `resetAfterMs` recomeça a contagem.
 */
export function registerTap(
  taps: number[],
  now: number,
  { resetAfterMs = 2000, maxTaps = 6 } = {}
): { taps: number[]; bpm: number | null } {
  const last = taps[taps.length - 1]
  const next = last !== undefined && now - last <= resetAfterMs ? [...taps, now] : [now]
  const trimmed = next.slice(-maxTaps)
  if (trimmed.length < 2) return { taps: trimmed, bpm: null }
  const intervals = trimmed.slice(1).map((t, i) => t - trimmed[i])
  const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length
  return { taps: trimmed, bpm: Math.round(60000 / avg) }
}

/** Andamento tradicional (italiano) correspondente ao BPM. */
export function tempoMarking(bpm: number): string {
  if (bpm < 45) return "Grave"
  if (bpm < 60) return "Largo"
  if (bpm < 66) return "Larghetto"
  if (bpm < 76) return "Adagio"
  if (bpm < 108) return "Andante"
  if (bpm < 120) return "Moderato"
  if (bpm < 168) return "Allegro"
  if (bpm < 200) return "Presto"
  return "Prestissimo"
}
