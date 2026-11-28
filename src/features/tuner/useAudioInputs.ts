import { useCallback, useEffect, useState } from "react"

export type AudioInput = { deviceId: string; label: string }

/**
 * Entradas de áudio do sistema (microfone, interface USB, pedaleira…).
 * Os nomes só aparecem depois que o navegador recebe permissão; a lista se
 * atualiza sozinha quando um dispositivo é conectado ou desconectado.
 */
export function useAudioInputs(refreshKey: unknown) {
  const [inputs, setInputs] = useState<AudioInput[]>([])

  const refresh = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return
    const devices = await navigator.mediaDevices.enumerateDevices()
    setInputs(
      devices
        .filter((d) => d.kind === "audioinput" && d.deviceId)
        .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Entrada ${i + 1}` }))
    )
  }, [])

  useEffect(() => {
    // a lista é sincronizada com o sistema (assíncrono), não derivada de estado
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
    const media = navigator.mediaDevices
    media?.addEventListener?.("devicechange", refresh)
    return () => media?.removeEventListener?.("devicechange", refresh)
  }, [refresh, refreshKey])

  return inputs
}

/** Nome mais curto para exibir ("Cuvave Cube Baby Analog Stereo" fica igual; tira prefixos do sistema). */
export function inputName(label: string) {
  return label.replace(/^Default - /i, "Padrão: ").replace(/^Padrão - /i, "Padrão: ")
}
