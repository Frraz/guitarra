import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { MicIcon, MicOffIcon, RotateCwIcon, TrophyIcon } from "lucide-react"
import { toast } from "sonner"

import { Field, Panel } from "@/components/layout/Page"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Segmented } from "@/components/ui/segmented"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { playAnswerSound } from "@/lib/audio/ui-sounds"
import { frequencyToMidi, portugueseName, prettyName } from "@/lib/music/notes"
import { mod12 } from "@/lib/music/scales"
import { noteName } from "@/features/chords/shapes"
import { usePitchDetector } from "@/features/tuner/usePitchDetector"
import { usePractice } from "@/stores/practice"
import { useSettings, type NoteGamePrefs } from "@/stores/settings"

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
  {
    id: "todas",
    label: "Todas, até a casa 12",
    strings: [0, 1, 2, 3, 4, 5],
    to: 12,
  },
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
    const string =
      range.strings[Math.floor(Math.random() * range.strings.length)]
    const fret = Math.floor(Math.random() * (range.to + 1))
    const pos = { string, fret }
    if (onlyNaturals && !NATURALS.includes(pcAt(pos))) continue
    if (avoid && avoid.string === pos.string && avoid.fret === pos.fret)
      continue
    return pos
  }
  return { string: range.strings[0], fret: 5 }
}

export function NotesGame() {
  const prefs = useSettings((s) => s.noteGamePrefs)
  const { mode, rangeId, naturals } = prefs
  const range = RANGES.find((r) => r.id === rangeId) ?? RANGES[0]
  const [target, setTarget] = useState<Pos>(() => randomPos(range, naturals))
  const [feedback, setFeedback] = useState<{
    ok: boolean
    picked?: Pos
    pc?: number
  } | null>(null)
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
      if (useSettings.getState().uiSounds) playAnswerSound(ok)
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
  const answerPcs = naturals ? NATURALS : PCS

  // teclado: C D E F G A B respondem no "Qual é a nota?"
  useEffect(() => {
    if (mode !== "qual") return
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, [role='combobox']")
      )
        return
      const pc = LETTER_PC[event.key.toLowerCase()]
      if (pc === undefined) return
      event.preventDefault()
      answer(pc === targetPc, { pc })
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mode, answer, targetPc])

  // microfone / pedaleira: confere a nota tocada (qualquer oitava) no modo "Ache a nota"
  const { sensitivity, inputDeviceId, inputChannel, inputGainDb } =
    useSettings()
  const detector = usePitchDetector({
    sensitivity,
    deviceId: inputDeviceId,
    channel: inputChannel,
    gainDb: inputGainDb,
  })
  const listening = detector.status === "listening"
  const heardPc =
    detector.live && detector.frequency
      ? mod12(Math.round(frequencyToMidi(detector.frequency)))
      : null
  const stableSince = useRef<{ pc: number; at: number } | null>(null)
  useEffect(() => {
    if (!listening || mode !== "ache" || feedback || heardPc === null) {
      stableSince.current = null
      return
    }
    const now = performance.now()
    if (stableSince.current?.pc !== heardPc)
      stableSince.current = { pc: heardPc, at: now }
    else if (now - stableSince.current.at > 250) {
      stableSince.current = null
      answer(heardPc === targetPc, { pc: heardPc })
    }
  }, [heardPc, listening, mode, feedback, targetPc, answer])

  const dots: Dot[] = useMemo(() => {
    if (mode === "qual") {
      const list: Dot[] = [
        {
          ...target,
          kind: feedback ? (feedback.ok ? "hit" : "miss") : "active",
          label: feedback ? prettyName(noteName(targetPc)) : "?",
        },
      ]
      return list
    }
    if (!feedback) return []
    const list: Dot[] = []
    // mostra onde a nota estava na corda pedida
    for (let fret = 0; fret <= range.to; fret++) {
      const pos = { string: target.string, fret }
      if (pcAt(pos) === targetPc)
        list.push({
          ...pos,
          kind: "hit",
          label: prettyName(noteName(targetPc)),
        })
    }
    if (feedback.picked && !feedback.ok)
      list.push({
        ...feedback.picked,
        kind: "miss",
        label: prettyName(noteName(pcAt(feedback.picked))),
      })
    return list
  }, [mode, target, feedback, targetPc, range.to])

  /** Muda modo, região ou notas. A contagem recomeça, e o aviso diz isso. */
  const change = (patch: Partial<NoteGamePrefs>) => {
    const next = { ...prefs, ...patch }
    useSettings.getState().set({ noteGamePrefs: next })
    const r = RANGES.find((x) => x.id === next.rangeId) ?? RANGES[0]
    if (score.total > 0) toast("Contagem recomeçada para o novo ajuste")
    setScore({ correct: 0, total: 0, streak: 0 })
    nextQuestion(r, next.naturals)
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-[68ch] text-muted-foreground">
        Saber onde está cada nota é o que deixa você mudar de tom, achar a
        tônica e improvisar em qualquer lugar do braço. Comece pelas cordas 6 e
        5 (onde ficam as tônicas dos power chords e das pestanas). Dois minutos
        por dia bastam.
      </p>

      <Panel tone="sunken" className="flex flex-wrap items-end gap-x-8 gap-y-5">
        <Field label="Modo">
          {(id) => (
            <Segmented
              aria-labelledby={id}
              value={mode}
              onValueChange={(v) => change({ mode: v as Mode })}
              options={[
                { value: "qual", label: "Qual é a nota?" },
                { value: "ache", label: "Ache a nota" },
              ]}
            />
          )}
        </Field>
        <Field label="Região">
          {(id) => (
            <Segmented
              aria-labelledby={id}
              value={rangeId}
              onValueChange={(v) => change({ rangeId: v })}
              options={RANGES.map((r) => ({ value: r.id, label: r.label }))}
            />
          )}
        </Field>
        <Field label="Notas">
          {(id) => (
            <Segmented
              aria-labelledby={id}
              value={naturals ? "naturais" : "todas"}
              onValueChange={(v) => change({ naturals: v === "naturais" })}
              options={[
                { value: "naturais", label: "Só naturais" },
                { value: "todas", label: "Com ♯ e ♭" },
              ]}
            />
          )}
        </Field>
        {mode === "ache" && (
          <Button
            variant={listening ? "secondary" : "outline"}
            onClick={() =>
              listening ? detector.stop() : void detector.start()
            }
          >
            {listening ? (
              <MicOffIcon data-icon="inline-start" />
            ) : (
              <MicIcon data-icon="inline-start" />
            )}
            {listening ? "Desligar microfone" : "Responder tocando (microfone)"}
          </Button>
        )}
      </Panel>

      <Panel tone="raised" pad="lg" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2
            aria-live="polite"
            className="font-display text-4xl leading-none font-extrabold tracking-tight"
          >
            {mode === "qual" ? (
              <>Que nota é essa?</>
            ) : (
              <>
                Ache o{" "}
                <span className="text-primary">{answerLabel(targetPc)}</span> na{" "}
                {stringNumber(target.string)}ª corda
              </>
            )}
          </h2>
          <dl className="flex items-center gap-5 text-sm text-muted-foreground tabular-nums">
            <div className="flex gap-1.5">
              <dt>Acertos</dt>
              <dd className="font-semibold text-foreground">
                {score.correct} de {score.total}
              </dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Sequência</dt>
              <dd
                key={score.streak}
                className={cn(
                  "font-semibold text-foreground",
                  score.streak > 0 &&
                    "motion-safe:animate-[pop-in_200ms_cubic-bezier(0.23,1,0.32,1)]"
                )}
              >
                {score.streak}
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="flex items-center gap-1">
                <TrophyIcon className="size-4 text-primary" aria-hidden />
                Recorde
              </dt>
              <dd className="font-semibold text-foreground">{stats.best}</dd>
            </div>
          </dl>
        </div>

        <div
          key={feedback ? `fb-${score.total}` : "pergunta"}
          className={cn(
            "-mx-1 overflow-x-auto px-1 lg:mx-auto lg:w-full lg:max-w-[64rem]",
            feedback &&
              !feedback.ok &&
              "motion-safe:animate-[shake-x_320ms_ease-in-out]"
          )}
        >
          <Fretboard
            from={0}
            to={range.to}
            dots={dots}
            onPick={
              mode === "ache" && !feedback
                ? (pos) =>
                    answer(
                      pos.string === target.string && pcAt(pos) === targetPc,
                      { picked: pos }
                    )
                : undefined
            }
            label={
              mode === "qual"
                ? `Casa marcada: ${stringNumber(target.string)}ª corda, casa ${target.fret}`
                : `Ache a nota na ${stringNumber(target.string)}ª corda. Use as setas e Enter, ou clique na casa.`
            }
            className={cn(
              range.to > 12
                ? "min-w-[50rem] xl:min-w-0"
                : "min-w-[38rem] lg:min-w-0"
            )}
          />
        </div>

        <p
          role="status"
          className={cn(
            "min-h-8 font-display text-2xl font-bold",
            feedback?.ok ? "text-in-tune" : "text-off-tune",
            feedback?.ok &&
              "motion-safe:animate-[pop-in_200ms_cubic-bezier(0.23,1,0.32,1)]"
          )}
        >
          {feedback &&
            (feedback.ok
              ? "Isso!"
              : mode === "qual"
                ? `Era ${answerLabel(targetPc)}.`
                : feedback.pc !== undefined
                  ? `Você tocou ${answerLabel(feedback.pc)}. Era ${answerLabel(targetPc)}.`
                  : `Aí é ${answerLabel(pcAt(feedback.picked!))}. Veja onde fica o ${answerLabel(targetPc)}.`)}
        </p>

        {mode === "qual" && (
          <div
            className={cn(
              "grid gap-2",
              naturals
                ? "grid-cols-4 sm:grid-cols-7"
                : "grid-cols-3 sm:grid-cols-6"
            )}
          >
            {answerPcs.map((pc) => {
              const letter = noteName(pc).length === 1 ? noteName(pc) : null
              return (
                <Button
                  key={pc}
                  variant="outline"
                  disabled={Boolean(feedback)}
                  className={cn(
                    "h-12 justify-center gap-2 text-base",
                    feedback &&
                      pc === targetPc &&
                      "border-in-tune text-in-tune disabled:opacity-100"
                  )}
                  onClick={() => answer(pc === targetPc, { pc })}
                >
                  {answerLabel(pc)}
                  {letter && (
                    <Kbd className="hidden md:inline-flex">{letter}</Kbd>
                  )}
                </Button>
              )
            })}
          </div>
        )}

        {mode === "ache" && listening && (
          <p className="text-sm text-muted-foreground">
            Ouvindo {detector.deviceLabel || "a entrada de áudio"}
            {heardPc !== null ? `: ${answerLabel(heardPc)}` : "…"} Toque a nota
            em qualquer oitava.
          </p>
        )}
        {mode === "ache" && detector.error && (
          <p className="text-sm text-destructive">{detector.error}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="ghost"
            className="w-fit text-muted-foreground"
            onClick={() => change({})}
          >
            <RotateCwIcon data-icon="inline-start" />
            Recomeçar a contagem
          </Button>
          <SoundToggle />
        </div>
      </Panel>
    </div>
  )
}

/** Letras do teclado → nota (naturais). */
const LETTER_PC: Record<string, number> = {
  c: 0,
  d: 2,
  e: 4,
  f: 5,
  g: 7,
  a: 9,
  b: 11,
}

function SoundToggle() {
  const on = useSettings((s) => s.uiSounds)
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-muted-foreground">
      <Switch
        size="sm"
        checked={on}
        onCheckedChange={(v) => useSettings.getState().set({ uiSounds: v })}
      />
      Som de acerto e erro
    </label>
  )
}
