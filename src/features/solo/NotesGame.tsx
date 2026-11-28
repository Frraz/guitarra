import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { MicIcon, MicOffIcon, RotateCwIcon, TrophyIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { frequencyToMidi, portugueseName, prettyName } from "@/lib/music/notes"
import { mod12 } from "@/lib/music/scales"
import { noteName } from "@/features/chords/shapes"
import { usePitchDetector } from "@/features/tuner/usePitchDetector"
import { usePractice } from "@/stores/practice"
import { useSettings } from "@/stores/settings"

import { Fretboard, type Dot } from "./Fretboard"
import { pcAt, stringNumber, type Pos } from "./fretboard"

/**
 * Jogo "Notas do braço": decorar onde fica cada nota, base para mudar de tom e
 * improvisar. Dois modos:
 *  - "Qual é a nota?": uma casa acende e você escolhe o nome;
 *  - "Ache a nota": aparece um nome e uma corda; você clica na casa (ou toca na
 *    guitarra, com o microfone ou a pedaleira ligados).
 */

type Mode = "qual" | "ache"

type Range = { id: string; label: string; strings: number[]; to: number }

const RANGES: Range[] = [
  { id: "graves", label: "6ª e 5ª cordas", strings: [0, 1], to: 12 },
  { id: "tres", label: "6ª, 5ª e 4ª", strings: [0, 1, 2], to: 12 },
  { id: "todas", label: "Todas, até a casa 12", strings: [0, 1, 2, 3, 4, 5], to: 12 },
  { id: "braco", label: "Braço inteiro", strings: [0, 1, 2, 3, 4, 5], to: 17 },
]

const PCS = Array.from({ length: 12 }, (_, i) => i)
const NATURALS = [0, 2, 4, 5, 7, 9, 11]

/** "C#" → "Dó♯ / Ré♭" para os botões de resposta. */
function answerLabel(pc: number) {
  const name = noteName(pc)
  if (name.length === 1) return portugueseName(name)
  const sharp = ["C#", "D#", "F#", "G#", "A#"][[1, 3, 6, 8, 10].indexOf(pc)]
  const flat = ["Db", "Eb", "Gb", "Ab", "Bb"][[1, 3, 6, 8, 10].indexOf(pc)]
  return `${portugueseName(sharp)} / ${portugueseName(flat)}`
}

function randomPos(range: Range, onlyNaturals: boolean, avoid?: Pos): Pos {
  for (let i = 0; i < 50; i++) {
    const string = range.strings[Math.floor(Math.random() * range.strings.length)]
    const fret = Math.floor(Math.random() * (range.to + 1))
    const pos = { string, fret }
    if (onlyNaturals && !NATURALS.includes(pcAt(pos))) continue
    if (avoid && avoid.string === pos.string && avoid.fret === pos.fret) continue
    return pos
  }
  return { string: range.strings[0], fret: 5 }
}

export function NotesGame() {
  const [mode, setMode] = useState<Mode>("qual")
  const [rangeId, setRangeId] = useState("graves")
  const [naturals, setNaturals] = useState(true)
  const range = RANGES.find((r) => r.id === rangeId)!
  const [target, setTarget] = useState<Pos>(() => randomPos(RANGES[0], true))
  const [feedback, setFeedback] = useState<{ ok: boolean; picked?: Pos; pc?: number } | null>(null)
  const [score, setScore] = useState({ correct: 0, total: 0, streak: 0 })
  const stats = usePractice((s) => s.noteGame)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const nextQuestion = useCallback(
    (r = range, nat = naturals) => {
      setFeedback(null)
      setTarget((prev) => randomPos(r, nat, prev))
    },
    [range, naturals]
  )

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  const answer = useCallback(
    (ok: boolean, extra: { picked?: Pos; pc?: number } = {}) => {
      if (feedback) return
      setFeedback({ ok, ...extra })
      setScore((s) => {
        const streak = ok ? s.streak + 1 : 0
        usePractice.getState().recordNoteAnswer(ok, streak)
        return { correct: s.correct + (ok ? 1 : 0), total: s.total + 1, streak }
      })
      timer.current = setTimeout(() => nextQuestion(), ok ? 650 : 1600)
    },
    [feedback, nextQuestion]
  )

  const targetPc = pcAt(target)

  // microfone / pedaleira: confere a nota tocada (qualquer oitava) no modo "Ache a nota"
  const { sensitivity, inputDeviceId, inputChannel, inputGainDb } = useSettings()
  const detector = usePitchDetector({ sensitivity, deviceId: inputDeviceId, channel: inputChannel, gainDb: inputGainDb })
  const listening = detector.status === "listening"
  const heardPc = detector.live && detector.frequency ? mod12(Math.round(frequencyToMidi(detector.frequency))) : null
  const stableSince = useRef<{ pc: number; at: number } | null>(null)
  useEffect(() => {
    if (!listening || mode !== "ache" || feedback || heardPc === null) {
      stableSince.current = null
      return
    }
    const now = performance.now()
    if (stableSince.current?.pc !== heardPc) stableSince.current = { pc: heardPc, at: now }
    else if (now - stableSince.current.at > 250) {
      stableSince.current = null
      answer(heardPc === targetPc, { pc: heardPc })
    }
  }, [heardPc, listening, mode, feedback, targetPc, answer])

  const dots: Dot[] = useMemo(() => {
    if (mode === "qual") {
      const list: Dot[] = [{ ...target, kind: feedback ? (feedback.ok ? "hit" : "miss") : "active", label: feedback ? prettyName(noteName(targetPc)) : "?" }]
      return list
    }
    if (!feedback) return []
    const list: Dot[] = []
    // mostra onde a nota estava na corda pedida
    for (let fret = 0; fret <= range.to; fret++) {
      const pos = { string: target.string, fret }
      if (pcAt(pos) === targetPc) list.push({ ...pos, kind: "hit", label: prettyName(noteName(targetPc)) })
    }
    if (feedback.picked && !feedback.ok) list.push({ ...feedback.picked, kind: "miss", label: prettyName(noteName(pcAt(feedback.picked))) })
    return list
  }, [mode, target, feedback, targetPc, range.to])

  const reset = (patch: { mode?: Mode; rangeId?: string; naturals?: boolean }) => {
    const r = RANGES.find((x) => x.id === (patch.rangeId ?? rangeId))!
    const nat = patch.naturals ?? naturals
    if (patch.mode) setMode(patch.mode)
    if (patch.rangeId) setRangeId(patch.rangeId)
    if (patch.naturals !== undefined) setNaturals(patch.naturals)
    setScore({ correct: 0, total: 0, streak: 0 })
    nextQuestion(r, nat)
  }

  const answerPcs = naturals ? NATURALS : PCS

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-[68ch] text-muted-foreground">
        Saber onde está cada nota é o que deixa você mudar de tom, achar a tônica e improvisar em qualquer lugar do braço.
        Comece pelas cordas 6 e 5 (onde ficam as tônicas dos power chords e das pestanas). Dois minutos por dia bastam.
      </p>

      <div className="flex flex-wrap items-end gap-x-8 gap-y-4 rounded-3xl border border-border bg-card/60 p-5">
        <div className="flex flex-col gap-2">
          <Label id="ng-mode">Modo</Label>
          <ToggleGroup type="single" variant="outline" aria-labelledby="ng-mode" value={mode} onValueChange={(v) => v && reset({ mode: v as Mode })}>
            <ToggleGroupItem value="qual" className="h-10 px-3">Qual é a nota?</ToggleGroupItem>
            <ToggleGroupItem value="ache" className="h-10 px-3">Ache a nota</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div className="flex flex-col gap-2">
          <Label id="ng-range">Região</Label>
          <ToggleGroup type="single" variant="outline" aria-labelledby="ng-range" value={rangeId} onValueChange={(v) => v && reset({ rangeId: v })}>
            {RANGES.map((r) => (
              <ToggleGroupItem key={r.id} value={r.id} className="h-10 px-3">
                {r.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <div className="flex flex-col gap-2">
          <Label id="ng-notes">Notas</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-labelledby="ng-notes"
            value={naturals ? "naturais" : "todas"}
            onValueChange={(v) => v && reset({ naturals: v === "naturais" })}
          >
            <ToggleGroupItem value="naturais" className="h-10 px-3">Só naturais</ToggleGroupItem>
            <ToggleGroupItem value="todas" className="h-10 px-3">Com ♯ e ♭</ToggleGroupItem>
          </ToggleGroup>
        </div>
        {mode === "ache" && (
          <Button variant={listening ? "secondary" : "outline"} className="h-10" onClick={() => (listening ? detector.stop() : void detector.start())}>
            {listening ? <MicOffIcon data-icon="inline-start" /> : <MicIcon data-icon="inline-start" />}
            {listening ? "Desligar microfone" : "Responder tocando (microfone)"}
          </Button>
        )}
      </div>

      <section aria-live="polite" className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 md:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="font-display text-4xl font-extrabold tracking-tight">
            {mode === "qual" ? (
              <>Que nota é essa?</>
            ) : (
              <>
                Ache o <span className="text-primary">{answerLabel(targetPc)}</span> na {stringNumber(target.string)}ª corda
              </>
            )}
          </h2>
          <p className="flex items-center gap-4 text-sm text-muted-foreground tabular-nums">
            <span>
              <span className="font-semibold text-foreground">{score.correct}</span> de {score.total}
            </span>
            <span>
              Sequência: <span className="font-semibold text-foreground">{score.streak}</span>
            </span>
            <span className="flex items-center gap-1">
              <TrophyIcon className="size-4 text-primary" aria-hidden />
              Recorde: <span className="font-semibold text-foreground">{stats.best}</span>
            </span>
          </p>
        </div>

        <div className="overflow-x-auto">
          <Fretboard
            from={0}
            to={range.to}
            dots={dots}
            onPick={mode === "ache" && !feedback ? (pos) => answer(pos.string === target.string && pcAt(pos) === targetPc, { picked: pos }) : undefined}
            label={mode === "qual" ? `Casa marcada: ${stringNumber(target.string)}ª corda, casa ${target.fret}` : `Ache a nota na ${stringNumber(target.string)}ª corda`}
            className={cn(range.to > 12 ? "min-w-[820px]" : "min-w-[620px]")}
          />
        </div>

        {feedback && (
          <p className={cn("font-display text-2xl font-bold", feedback.ok ? "text-in-tune" : "text-off-tune")}>
            {feedback.ok
              ? "Isso!"
              : mode === "qual"
                ? `Era ${answerLabel(targetPc)}.`
                : feedback.pc !== undefined
                  ? `Você tocou ${answerLabel(feedback.pc)}. Era ${answerLabel(targetPc)}.`
                  : `Aí é ${answerLabel(pcAt(feedback.picked!))}. Veja onde fica o ${answerLabel(targetPc)}.`}
          </p>
        )}

        {mode === "qual" && (
          <div className={cn("grid gap-2", naturals ? "grid-cols-4 sm:grid-cols-7" : "grid-cols-3 sm:grid-cols-6")}>
            {answerPcs.map((pc) => (
              <Button
                key={pc}
                variant="outline"
                disabled={Boolean(feedback)}
                className={cn("h-12 text-base", feedback && pc === targetPc && "border-in-tune text-in-tune")}
                onClick={() => answer(pc === targetPc, { pc })}
              >
                {answerLabel(pc)}
              </Button>
            ))}
          </div>
        )}

        {mode === "ache" && listening && (
          <p className="text-sm text-muted-foreground">
            Ouvindo {detector.deviceLabel || "a entrada de áudio"}
            {heardPc !== null ? `: ${answerLabel(heardPc)}` : "…"} Toque a nota em qualquer oitava.
          </p>
        )}
        {mode === "ache" && detector.error && <p className="text-sm text-destructive">{detector.error}</p>}

        <Button variant="ghost" className="w-fit text-muted-foreground" onClick={() => reset({})}>
          <RotateCwIcon data-icon="inline-start" />
          Recomeçar a contagem
        </Button>
      </section>
    </div>
  )
}
