/**
 * Onde as preferências e o progresso (zustand persist) são guardados: na conta,
 * no servidor, e não no navegador. Assim cada pessoa vê só as suas coisas, em
 * qualquer aparelho.
 *
 * O estado chega todo de uma vez antes do app abrir (loadAccountState) e fica
 * numa cópia em memória; cada mudança é enviada alguns segundos depois, junto
 * com as outras. Sem conta (nos testes), funciona só em memória.
 */
import { createJSONStorage, type StateStorage } from "zustand/middleware"

const API = "/api/conta/estado"
const DELAY = 2500

let cache: Record<string, string> = {}
let enabled = false
let timer: ReturnType<typeof setTimeout> | undefined
let dirty = false

function send(keepalive = false) {
  clearTimeout(timer)
  if (!enabled || !dirty) return
  dirty = false
  const body = JSON.stringify(cache)
  void fetch(API, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body,
    // ao fechar a aba, o navegador ainda termina o envio (até 64 KB)
    keepalive: keepalive && body.length < 60_000,
  })
    .then((res) => {
      if (!res.ok) dirty = true
    })
    .catch(() => {
      dirty = true
    })
}

function schedule() {
  dirty = true
  clearTimeout(timer)
  timer = setTimeout(() => send(), DELAY)
}

const storage: StateStorage = {
  getItem: (name) => cache[name] ?? null,
  setItem: (name, value) => {
    if (cache[name] === value) return
    cache[name] = value
    schedule()
  },
  removeItem: (name) => {
    delete cache[name]
    schedule()
  },
}

/** Passe em `persist(..., { storage: accountStorage })`. */
export const accountStorage = createJSONStorage(() => storage)

/** Busca o estado da conta. Chamar antes de importar as telas (que criam as stores). */
export async function loadAccountState() {
  const res = await fetch(API, { cache: "no-store" })
  if (!res.ok) throw new Error(`Não foi possível carregar os seus dados (erro ${res.status}).`)
  const data: unknown = await res.json()
  cache = {}
  if (data && typeof data === "object")
    for (const [k, v] of Object.entries(data)) if (typeof v === "string") cache[k] = v
  enabled = true
  addEventListener("pagehide", () => send(true))
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") send(true)
  })
}

/** Envia já o que estiver pendente (antes de sair da conta). */
export async function flushAccountState() {
  clearTimeout(timer)
  if (!enabled || !dirty) return
  dirty = false
  await fetch(API, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cache) }).catch(
    () => {},
  )
}
