import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import {
  AudioLinesIcon,
  CrosshairIcon,
  FileAudioIcon,
  HeadphonesIcon,
  LinkIcon,
  LoaderCircleIcon,
  MinusIcon,
  PlusIcon,
  SplitIcon,
  Trash2Icon,
  TriangleAlertIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ConsoleGroup } from "@/components/practice/PlayerLayout"
import { SwitchRow } from "@/components/practice/PracticeTools"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { Label } from "@/components/ui/label"
import { Segmented } from "@/components/ui/segmented"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"

import { deleteAudio, requestSeparation, separationStatus, uploadAudio, type SeparationStatus } from "../api"
import { decodeFile, forgetAudio, formatTime, type SongAudio } from "../audio/load"
import { Waveform } from "../audio/Waveform"
import { STEM_NAMES, STEMS, type Song, type StemId, type SyncPoint } from "../model"
import { useRepPrefs, type SongPrefs, type StemMix } from "../prefs"
import type { SongPlayer } from "./engine"
import { parseYouTubeId, type YTPlayer } from "./youtube"
import { YouTubeEmbed } from "./YouTubeEmbed"

const MAX_AUDIO = 60 * 1024 * 1024

// ---------------------------------------------------------------- gravação

export function AudioPanel({
  song,
  audio,
  player,
  getAudioTime,
  loopTimes,
  onSongChange,
  onYouTube,
  currentMeasure,
}: {
  song: Song
  audio: SongAudio
  player: SongPlayer
  getAudioTime: () => number
  loopTimes: [number, number] | null
  onSongChange: (next: Song) => Promise<void>
  onYouTube: (p: YTPlayer | null) => void
  currentMeasure: number
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [link, setLink] = useState("")
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const linkId = useId()

  const pickFile = async (file: File) => {
    setError(null)
    if (file.size > MAX_AUDIO) return setError("Arquivo grande demais (máximo 60 MB). Exporte em mp3 ou m4a.")
    try {
      setBusy("Abrindo o áudio…")
      const buffer = await decodeFile(file)
      setBusy("Enviando…")
      const { ext, size } = await uploadAudio(song.id, file)
      forgetAudio(song.id)
      await onSongChange({
        ...song,
        audio: { kind: "file", name: file.name.slice(0, 200), ext, size, duration: Math.round(buffer.duration * 1000) / 1000 },
      })
      toast("Gravação pronta. Agora sincronize: toque e marque onde começa o compasso 1.")
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const submitLink = async () => {
    setError(null)
    const videoId = parseYouTubeId(link)
    if (!videoId) return setError("Não reconheci o link. Cole o endereço do vídeo do YouTube.")
    if (song.audio?.kind === "file") await deleteAudio(song.id).catch(() => {})
    await onSongChange({ ...song, audio: { kind: "youtube", videoId } })
    setLink("")
  }

  const remove = async () => {
    player.stop()
    if (song.audio?.kind === "file") await deleteAudio(song.id).catch(() => {})
    forgetAudio(song.id)
    await onSongChange({ ...song, audio: undefined, sync: undefined })
  }

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      accept="audio/*,.mp3,.m4a,.ogg,.opus,.wav,.flac,.webm"
      className="sr-only"
      tabIndex={-1}
      onChange={(e) => {
        const f = e.target.files?.[0]
        if (f) void pickFile(f)
        e.target.value = ""
      }}
    />
  )

  if (!song.audio) {
    return (
      <ConsoleGroup title="Gravação">
        <p className="text-sm text-muted-foreground">
          Coloque a música para tocar junto com a tab. Com arquivo, você muda velocidade e tom e separa os instrumentos.
        </p>
        {fileInput}
        <Button onClick={() => fileRef.current?.click()} disabled={Boolean(busy)} className="h-11">
          {busy ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <FileAudioIcon data-icon="inline-start" />}
          {busy ?? "Enviar arquivo de áudio"}
        </Button>
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void submitLink()
          }}
        >
          <Label htmlFor={linkId}>Ou um vídeo do YouTube</Label>
          <div className="flex gap-2">
            <Input
              id={linkId}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://youtu.be/…"
              className="h-10"
            />
            <Button type="submit" variant="outline" disabled={!link.trim()} aria-label="Usar este vídeo">
              <LinkIcon />
            </Button>
          </div>
        </form>
        {error && <ErrorLine>{error}</ErrorLine>}
      </ConsoleGroup>
    )
  }

  const markers = (song.sync ?? []).map((p, k, list) => ({
    t: p.t,
    // em sincronia densa, só alguns números
    label: list.length > 24 && k % 4 !== 0 ? "" : String(p.m + 1),
  }))

  return (
    <ConsoleGroup title="Gravação">
      {fileInput}
      {song.audio.kind === "youtube" ? (
        <>
          <YouTubeEmbed videoId={song.audio.videoId} onPlayer={onYouTube} onPausedByUser={() => player.stop()} />
          <p className="text-xs text-muted-foreground">
            Pelo YouTube, a tab segue o vídeo com precisão menor e o tom não muda. Para treino fino, use um arquivo.
          </p>
        </>
      ) : audio.status === "loading" ? (
        <div className="flex h-[72px] items-center justify-center gap-2 rounded-lg bg-rail/80 text-sm text-muted-foreground">
          <LoaderCircleIcon className="size-4 animate-spin" aria-hidden />
          Abrindo a gravação…
        </div>
      ) : audio.status === "error" ? (
        <ErrorLine>{audio.error}</ErrorLine>
      ) : audio.peaks ? (
        <div className="flex flex-col gap-1">
          <Waveform
            peaks={audio.peaks}
            duration={audio.duration}
            getTime={getAudioTime}
            loop={loopTimes}
            markers={markers}
            onSeek={(t) => player.seekT(t)}
          />
          <p className="flex justify-between text-xs text-muted-foreground tabular-nums">
            <span className="truncate">{song.audio.name}</span>
            <span>{formatTime(audio.duration)}</span>
          </p>
        </div>
      ) : null}

      <SyncTools song={song} player={player} onSongChange={onSongChange} currentMeasure={currentMeasure} />

      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()} disabled={Boolean(busy)}>
          {busy ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : <AudioLinesIcon data-icon="inline-start" />}
          {busy ?? "Trocar por arquivo"}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => void remove()} className="text-muted-foreground">
          <Trash2Icon data-icon="inline-start" />
          Tirar gravação
        </Button>
      </div>
      {error && <ErrorLine>{error}</ErrorLine>}
    </ConsoleGroup>
  )
}

function ErrorLine({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
      <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
      {children}
    </p>
  )
}

// ---------------------------------------------------------------- sincronia

/**
 * Sincronia da tab com a gravação. Jeito rápido: tocar e marcar onde começa
 * o compasso 1 (o resto segue o BPM). Jeito preciso: "marcar compassos",
 * tocando M (ou o botão) no começo de cada compasso enquanto a música toca.
 */
function SyncTools({
  song,
  player,
  onSongChange,
  currentMeasure,
}: {
  song: Song
  player: SongPlayer
  onSongChange: (next: Song) => Promise<void>
  currentMeasure: number
}) {
  const [marking, setMarking] = useState<{ start: number; next: number; points: SyncPoint[] } | null>(null)
  const savedMix = useRef<{ synthOn: boolean; clickOn: boolean } | null>(null)
  const points = song.sync ?? []
  const total = song.measures.length

  const startMarking = async () => {
    const start = Math.max(0, Math.min(currentMeasure, total - 1))
    const known = points.find((p) => p.m === start)
    const mix = player.getMix()
    savedMix.current = { synthOn: mix.synthOn, clickOn: mix.clickOn }
    player.setMix({ synthOn: false, clickOn: false })
    setMarking({ start, next: start, points: [] })
    // começa um pouco antes, para dar tempo de entrar no ritmo
    const from = known ? Math.max(0, known.t - 3) : Math.max(0, player.audioTime() - 1)
    player.stop()
    player.seekT(from)
    await player.play()
  }

  const mark = () =>
    setMarking((m) => {
      if (!m || m.next >= total) return m
      return { ...m, next: m.next + 1, points: [...m.points, { m: m.next, t: Math.round(player.audioTime() * 1000) / 1000 }] }
    })

  const finish = async (save: boolean) => {
    const m = marking
    setMarking(null)
    player.stop()
    if (savedMix.current) player.setMix(savedMix.current)
    savedMix.current = null
    if (!save || !m || m.points.length === 0) return
    const last = m.points[m.points.length - 1].m
    const kept = points.filter((p) => p.m < m.start || p.m > last)
    await onSongChange({ ...song, sync: [...kept, ...m.points].sort((a, b) => a.m - b.m) })
    toast(`${m.points.length} compasso${m.points.length === 1 ? "" : "s"} sincronizado${m.points.length === 1 ? "" : "s"}.`)
  }

  // M marca, Esc conclui (enquanto marca)
  useEffect(() => {
    if (!marking) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "m" || e.key === "M") {
        e.preventDefault()
        if (!e.repeat) mark()
      } else if (e.key === "Escape") {
        void finish(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const firstHere = async () => {
    const t = Math.max(0, Math.round(player.audioTime() * 1000) / 1000)
    await onSongChange({ ...song, sync: [{ m: 0, t }] })
    toast(`Compasso 1 em ${formatTime(t)}. O resto segue o andamento de ${song.bpm} BPM.`)
  }

  const nudge = async (dt: number) => {
    if (!points.length) return
    await onSongChange({ ...song, sync: points.map((p) => ({ ...p, t: Math.max(0, Math.round((p.t + dt) * 1000) / 1000) })) })
  }

  if (marking) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-primary/50 bg-primary/8 p-4">
        <p className="text-sm">
          Toque <Kbd>M</Kbd> (ou o botão) bem no <strong>primeiro tempo</strong> de cada compasso, ouvindo a música.
        </p>
        <Button size="lg" onPointerDown={(e) => (e.preventDefault(), mark())} className="h-16 text-lg" disabled={marking.next >= total}>
          <CrosshairIcon data-icon="inline-start" />
          {marking.next >= total ? "Fim da tab" : `Começa o compasso ${marking.next + 1}`}
        </Button>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => void finish(true)} className="flex-1">
            Concluir ({marking.points.length})
          </Button>
          <Button variant="ghost" onClick={() => void finish(false)}>
            Cancelar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 border-t border-border/50 pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold">Sincronia</span>
        <span className="text-xs text-muted-foreground">
          {points.length === 0
            ? "a tab segue só o BPM"
            : points.length === 1
              ? `compasso 1 em ${formatTime(points[0].t)}`
              : `${points.length} compassos marcados`}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" onClick={() => void firstHere()} title="Toque a música e clique quando começar o compasso 1">
          Compasso 1 é agora
        </Button>
        <Button variant="outline" size="sm" onClick={() => void startMarking()} disabled={song.audio?.kind === "youtube"}>
          Marcar compassos
        </Button>
      </div>
      {points.length > 0 && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">Ajuste fino</span>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="xs" onClick={() => void nudge(-0.05)}>
              −50 ms
            </Button>
            <Button variant="ghost" size="xs" onClick={() => void nudge(0.05)}>
              +50 ms
            </Button>
            <Button variant="ghost" size="xs" onClick={() => void onSongChange({ ...song, sync: undefined })} className="text-muted-foreground">
              Apagar
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- velocidade e tom

export function SpeedPitchPanel({
  prefs,
  onChange,
  youtube,
}: {
  prefs: SongPrefs
  onChange: (patch: Partial<SongPrefs>) => void
  youtube: boolean
}) {
  const pct = Math.round(prefs.speed * 100)
  const presets = youtube ? [50, 75, 100] : [50, 60, 70, 80, 90, 100]
  const setPct = (v: number) => onChange({ speed: Math.max(25, Math.min(150, v)) / 100 })
  const semis = prefs.semitones
  return (
    <ConsoleGroup title="Velocidade e tom">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">Velocidade</span>
          <div className="flex items-center gap-1.5" role="group" aria-label="Velocidade">
            <Button variant="outline" size="icon-sm" aria-label="5% mais devagar" onClick={() => setPct(pct - 5)} disabled={youtube}>
              <MinusIcon />
            </Button>
            <output className="min-w-16 text-center font-display text-3xl leading-none font-extrabold tabular-nums">{pct}%</output>
            <Button variant="outline" size="icon-sm" aria-label="5% mais rápido" onClick={() => setPct(pct + 5)} disabled={youtube}>
              <PlusIcon />
            </Button>
          </div>
        </div>
        <Segmented
          value={String(pct)}
          onValueChange={(v) => setPct(Number(v))}
          aria-label="Velocidades prontas"
          size="sm"
          className="grid w-full grid-cols-6"
          itemClassName="px-0 tabular-nums"
          options={presets.map((p) => ({ value: String(p), label: `${p}%` }))}
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-sm font-medium">Tom da gravação</span>
          <span className="text-xs text-muted-foreground">
            {youtube
              ? "Só com arquivo de áudio"
              : semis === 0
                ? "Original"
                : `${semis > 0 ? "+" : ""}${semis} semitom${Math.abs(semis) === 1 ? "" : "s"}${Math.abs(semis) === 1 ? (semis > 0 ? " (meio tom acima)" : " (meio tom abaixo)") : ""}`}
          </span>
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Tom da gravação">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Meio tom abaixo"
            disabled={youtube || semis <= -6}
            onClick={() => onChange({ semitones: semis - 1 })}
          >
            <MinusIcon />
          </Button>
          <output className="min-w-10 text-center font-display text-2xl font-extrabold tabular-nums">
            {semis > 0 ? `+${semis}` : semis}
          </output>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Meio tom acima"
            disabled={youtube || semis >= 6}
            onClick={() => onChange({ semitones: semis + 1 })}
          >
            <PlusIcon />
          </Button>
        </div>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Música gravada meio tom abaixo (Guns, SOAD, Slipknot)? Suba +1 e toque com a guitarra na afinação padrão. A tab
        sintetizada acompanha.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="text-sm font-medium">Contagem antes</span>
        <Segmented
          value={String(prefs.countIn)}
          onValueChange={(v) => onChange({ countIn: Number(v) as 0 | 1 | 2 })}
          aria-label="Compassos de contagem"
          options={[
            { value: "0", label: "Sem" },
            { value: "1", label: "1 comp." },
            { value: "2", label: "2 comp." },
          ]}
        />
      </div>
    </ConsoleGroup>
  )
}

// ---------------------------------------------------------------- mixer

function VolumeRow({
  label,
  value,
  onValue,
  muted,
  onMute,
  solo,
  onSolo,
  disabled,
}: {
  label: string
  value: number
  onValue: (v: number) => void
  muted: boolean
  onMute: () => void
  solo?: boolean
  onSolo?: () => void
  disabled?: boolean
}) {
  return (
    <div className={cn("grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3", disabled && "opacity-50")}>
      <span className="truncate text-sm font-medium">{label}</span>
      <Slider
        value={[Math.round(value * 100)]}
        onValueChange={([v]) => onValue(v / 100)}
        max={100}
        step={1}
        aria-label={`Volume: ${label}`}
        disabled={disabled}
      />
      <div className="flex gap-1">
        <Button
          variant={muted ? "secondary" : "ghost"}
          size="icon-sm"
          aria-pressed={muted}
          aria-label={muted ? `Ligar ${label}` : `Calar ${label}`}
          onClick={onMute}
          disabled={disabled}
          className={cn(muted && "text-off-tune")}
        >
          {muted ? <VolumeXIcon /> : <Volume2Icon />}
        </Button>
        {onSolo && (
          <Button
            variant={solo ? "secondary" : "ghost"}
            size="icon-sm"
            aria-pressed={solo}
            aria-label={`Só ${label}`}
            title="Ouvir só esta faixa"
            onClick={onSolo}
            disabled={disabled}
            className={cn(solo && "text-primary")}
          >
            <HeadphonesIcon />
          </Button>
        )}
      </div>
    </div>
  )
}

export function MixerPanel({
  song,
  prefs,
  onChange,
  onSongChange,
}: {
  song: Song
  prefs: SongPrefs & { synthOn: boolean }
  onChange: (patch: Partial<SongPrefs>) => void
  onSongChange: (next: Song) => Promise<void>
}) {
  const distorted = useRepPrefs((s) => s.distorted)
  const setGlobal = useRepPrefs((s) => s.set)
  const file = song.audio?.kind === "file" ? song.audio : null
  const stems = file?.stems ?? []
  const stem = (id: StemId): StemMix => ({ volume: 1, mute: false, solo: false, ...prefs.stems[id] })
  const setStem = (id: StemId, patch: Partial<StemMix>) => onChange({ stems: { ...prefs.stems, [id]: { ...stem(id), ...patch } } })

  return (
    <ConsoleGroup title="Mixer">
      {song.audio && !(prefs.useStems && stems.length) && (
        <VolumeRow
          label="Gravação"
          value={prefs.music}
          onValue={(v) => onChange({ music: v })}
          muted={prefs.music === 0}
          onMute={() => onChange({ music: prefs.music === 0 ? 0.9 : 0 })}
        />
      )}
      {prefs.useStems &&
        STEMS.filter((s) => stems.includes(s)).map((s) => (
          <VolumeRow
            key={s}
            label={STEM_NAMES[s]}
            value={stem(s).volume}
            onValue={(v) => setStem(s, { volume: v })}
            muted={stem(s).mute}
            onMute={() => setStem(s, { mute: !stem(s).mute })}
            solo={stem(s).solo}
            onSolo={() => setStem(s, { solo: !stem(s).solo })}
          />
        ))}
      <VolumeRow
        label="Guitarra da tab"
        value={prefs.synth}
        onValue={(v) => onChange({ synth: v, synthOn: true })}
        muted={!prefs.synthOn}
        onMute={() => onChange({ synthOn: !prefs.synthOn })}
      />
      <VolumeRow
        label="Clique"
        value={prefs.click}
        onValue={(v) => onChange({ click: v, clickOn: true })}
        muted={!prefs.clickOn}
        onMute={() => onChange({ clickOn: !prefs.clickOn })}
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">Timbre da tab</span>
        <Segmented
          value={distorted ? "drive" : "limpo"}
          onValueChange={(v) => setGlobal({ distorted: v === "drive" })}
          aria-label="Timbre da guitarra da tab"
          options={[
            { value: "limpo", label: "Limpo" },
            { value: "drive", label: "Drive" },
          ]}
        />
      </div>
      {file && <StemsBlock song={song} prefs={prefs} onChange={onChange} onSongChange={onSongChange} />}
    </ConsoleGroup>
  )
}

/** Separação de faixas (Demucs no servidor): pedir, acompanhar, ligar. */
function StemsBlock({
  song,
  prefs,
  onChange,
  onSongChange,
}: {
  song: Song
  prefs: SongPrefs
  onChange: (patch: Partial<SongPrefs>) => void
  onSongChange: (next: Song) => Promise<void>
}) {
  const file = song.audio?.kind === "file" ? song.audio : null
  const has = Boolean(file?.stems?.length)
  const [status, setStatus] = useState<SeparationStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const active = status?.state === "queued" || status?.state === "running"
  const latest = useRef({ song, onSongChange })
  useEffect(() => {
    latest.current = { song, onSongChange }
  })

  useEffect(() => {
    if (has) return
    let stop = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      try {
        const s = await separationStatus(song.id)
        if (stop) return
        setStatus(s)
        if (s.state === "done" && s.stems?.length) {
          const cur = latest.current.song
          if (cur.audio?.kind === "file") {
            await latest.current.onSongChange({ ...cur, audio: { ...cur.audio, stems: s.stems } })
            toast("Faixas separadas! Ligue “Usar faixas separadas” no mixer.")
          }
          return
        }
        if (s.state === "queued" || s.state === "running") timer = setTimeout(poll, 2000)
      } catch {
        // servidor fora: tenta de novo depois
        if (!stop) timer = setTimeout(poll, 8000)
      }
    }
    void poll()
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [song.id, has, active])

  const start = async () => {
    setError(null)
    try {
      setStatus(await requestSeparation(song.id))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  if (has) {
    return (
      <div className="border-t border-border/50 pt-4">
        <SwitchRow
          label="Usar faixas separadas"
          description="Guitarra, baixo, bateria, voz, teclado e o resto, cada um no seu volume. Tire a guitarra e toque no lugar dela."
          checked={prefs.useStems}
          onCheckedChange={(v) => onChange({ useStems: v })}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 border-t border-border/50 pt-4">
      <div className="flex items-start gap-3">
        <SplitIcon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold">Separar instrumentos</span>
          <span className="text-xs leading-relaxed text-muted-foreground">
            A IA (Demucs) separa guitarra, baixo, bateria e voz. Leva alguns minutos e roda no servidor.
          </span>
        </div>
      </div>
      {active ? (
        <div className="flex flex-col gap-1.5">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-700"
              style={{ width: `${Math.max(3, Math.round((status?.progress ?? 0) * 100))}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {status?.state === "queued" ? "Na fila…" : `Separando… ${Math.round((status?.progress ?? 0) * 100)}%`} Pode sair desta
            tela.
          </span>
        </div>
      ) : (
        <Button variant="outline" onClick={() => void start()} disabled={status?.online === false}>
          <SplitIcon data-icon="inline-start" />
          Separar faixas
        </Button>
      )}
      {status?.state === "error" && <ErrorLine>{status.error ?? "A separação falhou."}</ErrorLine>}
      {status?.online === false && !active && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          O separador está desligado. No computador: <code className="text-foreground">pnpm separador</code>. No VPS:{" "}
          <code className="text-foreground">docker compose up -d separador</code>.
        </p>
      )}
      {error && <ErrorLine>{error}</ErrorLine>}
    </div>
  )
}

