/**
 * Um único AudioContext para o app inteiro (afinador, metrônomo e sons de referência).
 * Navegadores só liberam áudio após um gesto do usuário, por isso `resumeAudio`
 * deve ser chamado dentro de handlers de clique/tecla.
 */

let context: AudioContext | null = null
let master: GainNode | null = null

export function getAudioContext(): AudioContext {
  if (!context) {
    context = new AudioContext({ latencyHint: "interactive" })
    master = context.createGain()
    master.gain.value = 1
    master.connect(context.destination)
  }
  return context
}

/** Saída principal para os sons gerados pelo app (não usada pelo microfone). */
export function getMasterOutput(): GainNode {
  getAudioContext()
  return master!
}

export async function resumeAudio(): Promise<AudioContext> {
  const ctx = getAudioContext()
  if (ctx.state !== "running") await ctx.resume()
  return ctx
}
