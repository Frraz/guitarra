/**
 * Conta da sessão e chamadas da API de contas (server/contas.ts).
 */
import { create } from "zustand"

export type Conta = { id: string; usuario: string; email: string; admin: boolean }

export type StatusContas = { primeiraConta: boolean; cadastro: boolean; email: boolean }

export type ContaAdmin = Conta & {
  ativo: boolean
  criadoEm: string
  ultimoAcesso: string | null
  /** bytes usados na pasta da conta */
  espaco: number
}

/** A conta aberta (preenchida antes de o app montar). */
export const useConta = create<{ conta: Conta | null }>(() => ({ conta: null }))

export async function call<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, {
      method,
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error("O servidor não respondeu. Confira a internet e tente de novo.")
  }
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const message = data && typeof data === "object" && "erro" in data ? String(data.erro) : `Erro ${res.status}`
    throw Object.assign(new Error(message), { status: res.status })
  }
  return data as T
}

/** A conta da sessão, ou null se ninguém entrou. */
export async function contaAtual(): Promise<Conta | null> {
  try {
    return await call<Conta>("/api/conta/eu")
  } catch (error) {
    if ((error as { status?: number }).status === 401) return null
    throw error
  }
}

export const statusContas = () => call<StatusContas>("/api/conta/status")
export const entrar = (identificador: string, senha: string) =>
  call<Conta>("/api/conta/entrar", "POST", { identificador, senha })
export const criarConta = (campos: { usuario: string; email: string; senha: string; convite: string }) =>
  call<Conta>("/api/conta/criar", "POST", campos)
export const esqueciSenha = (identificador: string) => call<{ ok: true }>("/api/conta/esqueci", "POST", { identificador })
export const redefinirSenha = (token: string, senha: string) =>
  call<Conta>("/api/conta/redefinir", "POST", { token, senha })

export async function atualizarConta(campos: { usuario?: string; email?: string; senhaNova?: string; senhaAtual?: string }) {
  const conta = await call<Conta>("/api/conta/eu", "PATCH", campos)
  useConta.setState({ conta })
  return conta
}

export async function sair() {
  const { flushAccountState } = await import("@/lib/account-storage")
  await flushAccountState()
  await call("/api/conta/sair", "POST").catch(() => {})
  // recarrega do zero: nenhuma tela guarda dados da conta anterior
  location.assign("/")
}

// ----- administrador -----
export const listarContas = () => call<ContaAdmin[]>("/api/admin/usuarios")
export const criarContaAdmin = (campos: { usuario: string; email: string; senha: string; admin: boolean }) =>
  call<Conta>("/api/admin/usuarios", "POST", campos)
export const editarConta = (
  id: string,
  campos: Partial<{ usuario: string; email: string; senha: string; ativo: boolean; admin: boolean }>,
) => call<Conta & { ativo: boolean }>(`/api/admin/usuarios/${encodeURIComponent(id)}`, "PATCH", campos)
export const apagarConta = (id: string) => call(`/api/admin/usuarios/${encodeURIComponent(id)}`, "DELETE")
export const lerConvite = () => call<{ convite: string; origem: "painel" | "env" | null }>("/api/admin/convite")
export const salvarConvite = (convite: string) =>
  call<{ convite: string; origem: "painel" }>("/api/admin/convite", "PUT", { convite })

export const SENHA_MIN = 4
export const USUARIO_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/
