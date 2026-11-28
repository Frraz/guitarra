/**
 * Linha do tempo de uma progressão: transforma compassos em eventos de acorde
 * com início/duração em tempos (beats). Funções puras, sem dependência de áudio.
 */
import type { ChordId } from "@/features/chords/chords"

export type ChordEvent = {
  chord: ChordId
  /** tempo (beat) absoluto em que o acorde começa, a partir de 0 */
  startBeat: number
  beats: number
  measureIndex: number
  indexInMeasure: number
}

export type Timeline = {
  events: ChordEvent[]
  totalBeats: number
  beatsPerMeasure: number
}

export function buildTimeline(measures: ChordId[][], beatsPerMeasure = 4): Timeline {
  const events: ChordEvent[] = []
  let beat = 0
  measures.forEach((measure, measureIndex) => {
    const count = Math.max(1, measure.length)
    const base = Math.floor(beatsPerMeasure / count)
    let remainder = beatsPerMeasure - base * count
    measure.forEach((chord, indexInMeasure) => {
      // o resto (se houver) vai para os primeiros acordes do compasso
      const beats = base + (remainder > 0 ? 1 : 0)
      if (remainder > 0) remainder--
      events.push({ chord, startBeat: beat, beats, measureIndex, indexInMeasure })
      beat += beats
    })
  })
  return { events, totalBeats: beat, beatsPerMeasure }
}

export type TimelinePosition = {
  /** índice do evento atual em `timeline.events` */
  eventIndex: number
  /** índice do próximo evento (volta ao início no fim) */
  nextIndex: number
  /** tempo dentro do acorde atual (0-based) */
  beatInChord: number
  /** tempos restantes até a troca, contando o atual */
  beatsLeft: number
  /** volta atual da progressão (0-based) */
  loop: number
  /** tempo dentro da progressão (0-based) */
  beatInProgression: number
}

/** Posição na progressão para um tempo absoluto (contado desde o fim da contagem). */
export function positionAt(timeline: Timeline, absoluteBeat: number): TimelinePosition {
  const { events, totalBeats } = timeline
  const loop = Math.floor(absoluteBeat / totalBeats)
  const beatInProgression = ((absoluteBeat % totalBeats) + totalBeats) % totalBeats
  let eventIndex = events.length - 1
  for (let i = 0; i < events.length; i++) {
    const e = events[i]
    if (beatInProgression >= e.startBeat && beatInProgression < e.startBeat + e.beats) {
      eventIndex = i
      break
    }
  }
  const event = events[eventIndex]
  const beatInChord = beatInProgression - event.startBeat
  return {
    eventIndex,
    nextIndex: (eventIndex + 1) % events.length,
    beatInChord,
    beatsLeft: event.beats - beatInChord,
    loop,
    beatInProgression,
  }
}
