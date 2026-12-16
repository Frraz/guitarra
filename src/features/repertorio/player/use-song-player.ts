/**
 * Liga o motor do repertório (songPlayer) à tela: música, áudio, mixer,
 * velocidade/tom e o transporte global (luz-piloto, "tocando agora", e só
 * uma coisa tocando por vez).
 */
import { useCallback, useEffect, useSyncExternalStore } from "react"

import {
  externalStarted,
  externalStopped,
  externalTick,
  registerExternalPlayer,
} from "@/features/metronome/transport"
import { useSettings } from "@/stores/settings"

import type { Song, StemId } from "../model"
import { useRepPrefs, type SongPrefs } from "../prefs"
import { songPlayer } from "./engine"
import type { YTPlayer } from "./youtube"

let currentSong: Pick<Song, "id" | "title" | "bpm"> | null = null
let currentRate = 1

registerExternalPlayer("repertorio", { stop: () => songPlayer.stop() })
songPlayer.onTick = (tick) => externalTick("repertorio", tick)
songPlayer.onStop = () => externalStopped("repertorio")
songPlayer.subscribe(() => {
  if (songPlayer.isPlaying() && currentSong) {
    externalStarted("repertorio", {
      id: `rep:${currentSong.id}`,
      title: currentSong.title,
      defaultBpm: Math.round(currentSong.bpm * currentRate),
      subdivision: 1,
    })
  }
})

export function useSongPlayer(
  song: Song | null,
  {
    original,
    stems,
    youtube,
    prefs,
  }: {
    original?: AudioBuffer
    stems: Partial<Record<StemId, AudioBuffer>>
    youtube: YTPlayer | null
    prefs: SongPrefs & { synthOn: boolean }
  }
) {
  const distorted = useRepPrefs((s) => s.distorted)
  const clickSound = useSettings((s) => s.sound)

  useEffect(() => {
    if (!song) return
    currentSong = song
    songPlayer.setSong(song)
  }, [song])

  useEffect(() => {
    songPlayer.setBuffers({ original, stems })
  }, [original, stems])

  useEffect(() => {
    songPlayer.setYouTube(youtube)
  }, [youtube])

  useEffect(() => {
    songPlayer.setMix({
      music: prefs.music,
      useStems: prefs.useStems,
      stems: prefs.stems,
      synth: prefs.synth,
      synthOn: prefs.synthOn,
      click: prefs.click,
      clickOn: prefs.clickOn,
      clickSound,
      distorted,
    })
  }, [prefs.music, prefs.useStems, prefs.stems, prefs.synth, prefs.synthOn, prefs.click, prefs.clickOn, clickSound, distorted])

  useEffect(() => {
    currentRate = prefs.speed
    songPlayer.setOptions({ rate: prefs.speed, semitones: prefs.semitones, countIn: prefs.countIn })
  }, [prefs.speed, prefs.semitones, prefs.countIn])

  // ao sair da tela, para
  useEffect(() => () => songPlayer.stop(), [])

  const playing = useSyncExternalStore(
    (cb) => songPlayer.subscribe(cb),
    () => songPlayer.isPlaying()
  )
  const loop = useSyncExternalStore(
    (cb) => songPlayer.subscribe(cb),
    () => songPlayer.getLoop()
  )

  const toggle = useCallback(() => {
    if (songPlayer.isPlaying()) songPlayer.stop()
    else {
      if (song) useRepPrefs.getState().setSong(song.id, { lastPlayed: new Date().toISOString() })
      void songPlayer.play()
    }
  }, [song])

  const getPositionQ = useCallback(() => songPlayer.positionQ(), [])
  const getAudioTime = useCallback(() => songPlayer.audioTime(), [])

  return { playing, loop, toggle, getPositionQ, getAudioTime, player: songPlayer }
}
