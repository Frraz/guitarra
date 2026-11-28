import { describe, expect, it } from "vitest"

import { keyOwnership } from "@/hooks/use-transport-hotkeys"
import { roomImpulse } from "@/lib/audio/body"
import { panForFrequency } from "@/lib/audio/pluck"

/** Elemento falso: `closest` encontra o seletor se ele cita algum dos papéis/tags dados. */
const el = (...matches: string[]) => ({
  closest: (selector: string) =>
    matches.some((m) => selector.includes(m)) ? {} : null,
})

describe("atalhos do transporte", () => {
  it("campos de texto e menus ficam com todas as teclas", () => {
    expect(keyOwnership(el("input"))).toBe("all")
    expect(keyOwnership(el("[role='combobox']"))).toBe("all")
    expect(keyOwnership(el("[role='menuitem']"))).toBe("all")
  })

  it("grupos de opções, abas e sliders só ficam com as setas (Espaço continua tocando)", () => {
    expect(keyOwnership(el("[role='radio']"))).toBe("arrows")
    expect(keyOwnership(el("[role='tab']"))).toBe("arrows")
    expect(keyOwnership(el("[role='slider']"))).toBe("arrows")
  })

  it("botões comuns e o corpo da página não seguram nada", () => {
    expect(keyOwnership(el("button"))).toBe("none")
    expect(keyOwnership(null)).toBe("none")
    expect(keyOwnership({} as EventTarget)).toBe("none")
  })
})

describe("som", () => {
  it("abre as cordas no estéreo: grave à esquerda, agudo à direita, sem exagero", () => {
    const low = panForFrequency(82.41)
    const high = panForFrequency(329.63)
    expect(low).toBeLessThan(0)
    expect(high).toBeGreaterThan(0)
    for (const f of [40, 82.41, 196, 659.26, 2000]) {
      expect(Math.abs(panForFrequency(f))).toBeLessThanOrEqual(0.3)
    }
  })

  it("a sala começa com pré-delay, cai até o silêncio e tem dois canais diferentes", () => {
    const [left, right] = roomImpulse(48000)
    expect(left.length).toBe(Math.floor(48000 * 0.9))
    expect(left[0]).toBe(0)
    const energy = (a: Float32Array, from: number, to: number) =>
      a.slice(from, to).reduce((s, x) => s + x * x, 0)
    expect(energy(left, 400, 4800)).toBeGreaterThan(
      energy(left, left.length - 4400, left.length) * 50
    )
    expect(left.some((x, i) => x !== right[i])).toBe(true)
  })
})
