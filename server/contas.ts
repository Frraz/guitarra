/**
 * Contas do Guitarra: cadastro com código de convite, login por usuário ou
 * e-mail, sessão em cookie assinado, "Esqueci a senha" por e-mail e o painel
 * do administrador. Sem dependências: node:crypto e arquivos JSON.
 *
 *   GET    /api/conta/status          → { primeiraConta, cadastro, email } (público)
 *   POST   /api/conta/entrar          { identificador, senha }
 *   POST   /api/conta/sair
 *   POST   /api/conta/criar           { usuario, email, senha, convite }
 *   GET    /api/conta/eu              → a conta da sessão (401 sem sessão)
 *   PATCH  /api/conta/eu              { usuario?, email?, senhaNova?, senhaAtual? }
 *   GET    /api/conta/estado          → preferências e progresso (chave → JSON em texto)
 *   PUT    /api/conta/estado
 *   POST   /api/conta/esqueci         { identificador } → manda o link por e-mail
 *   POST   /api/conta/redefinir       { token, senha }
 *   GET    /api/admin/usuarios        (só administrador)
 *   POST   /api/admin/usuarios        { usuario, email, senha, admin? }
 *   PATCH  /api/admin/usuarios/:id    { usuario?, email?, senha?, ativo?, admin? }
 *   DELETE /api/admin/usuarios/:id    (apaga a conta e tudo dela)
 *   GET    /api/admin/convite
 *   PUT    /api/admin/convite         { convite } ("" fecha o cadastro)
 *
 * Arquivos (dentro da pasta de dados):
 *   contas.json                 contas e o código de convite definido no painel
 *   segredo                     chave das sessões (criada sozinha, só o dono lê)
 *   usuarios/<id>/              tudo de cada conta: estado.json,
 *                               minhas-progressoes.json, repertorio/
 *
 * A primeira conta criada vira administradora e herda os dados antigos da
 * pasta (de antes das contas existirem), se houver.
 */
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises"
import type { IncomingMessage, ServerResponse } from "node:http"
import { join } from "node:path"

import type { OriginCheck } from "./dados-api.ts"
import { sendJson } from "./dados-api.ts"
import { sendMail, type SmtpConfig } from "./email.ts"

export type Usuario = {
  id: string
  usuario: string
  email: string
  /** scrypt$<sal base64>$<hash base64> */
  senha: string
  admin: boolean
  ativo: boolean
  /** sobe a cada troca de senha ou desativação: derruba as sessões antigas */
  versao: number
  criadoEm: string
  ultimoAcesso?: string
}

/** O que a tela pode ver da conta. */
export type ContaPublica = Pick<Usuario, "id" | "usuario" | "email" | "admin">

type Arquivo = { usuarios: Usuario[]; convite?: string }

const COOKIE = "guitarra_sessao"
const SESSAO_DIAS = 60
const REDEFINIR_MIN = 60
const MAX_BODY = 64 * 1024
const MAX_ESTADO = 2 * 1024 * 1024

export const USUARIO_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/
const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/
export const SENHA_MIN = 4
const ESTADO_CHAVE = /^guitarra[:-][a-z0-9-]{1,40}$/

class Falha extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// ---------- senha ----------

function derive(senha: string, sal: Buffer): Promise<Buffer> {
  return new Promise((ok, fail) =>
    scrypt(senha.normalize("NFKC"), sal, 32, { N: 16384, r: 8, p: 1 }, (error, key) => (error ? fail(error) : ok(key))),
  )
}

export async function hashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16)
  return `scrypt$${sal.toString("base64")}$${(await derive(senha, sal)).toString("base64")}`
}

export async function confereSenha(senha: string, guardada: string): Promise<boolean> {
  const [tipo, sal, hash] = guardada.split("$")
  if (tipo !== "scrypt" || !sal || !hash) return false
  const esperado = Buffer.from(hash, "base64")
  const obtido = await derive(senha, Buffer.from(sal, "base64"))
  return obtido.length === esperado.length && timingSafeEqual(obtido, esperado)
}

// hash de mentira para gastar o mesmo tempo quando a conta não existe
const SENHA_FANTASMA = hashSenha(randomBytes(8).toString("hex"))

// ---------- validação ----------

function limpaUsuario(v: unknown): string {
  const s = typeof v === "string" ? v.trim().toLowerCase() : ""
  if (!USUARIO_RE.test(s))
    throw new Falha(400, "O usuário precisa ter de 3 a 32 caracteres: letras sem acento, números, ponto, hífen ou _ (sem espaços).")
  return s
}

function limpaEmail(v: unknown): string {
  const s = typeof v === "string" ? v.trim().toLowerCase() : ""
  if (s.length > 254 || !EMAIL_RE.test(s)) throw new Falha(400, "Confira o e-mail: ele parece incompleto.")
  return s
}

function limpaSenha(v: unknown): string {
  if (typeof v !== "string" || v.length < SENHA_MIN)
    throw new Falha(400, `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`)
  if (v.length > 200) throw new Falha(400, "Senha longa demais.")
  return v
}

const publica = (u: Usuario): ContaPublica => ({ id: u.id, usuario: u.usuario, email: u.email, admin: u.admin })

// ---------- limite de tentativas (senhas curtas pedem isso) ----------

class Limite {
  private hits = new Map<string, { n: number; ate: number }>()
  private max: number
  private janelaMs: number
  constructor(max: number, janelaMs: number) {
    this.max = max
    this.janelaMs = janelaMs
  }
  bloqueado(chave: string) {
    const h = this.hits.get(chave)
    return Boolean(h && h.ate > Date.now() && h.n >= this.max)
  }
  conta(chave: string) {
    const agora = Date.now()
    if (this.hits.size > 5000) for (const [k, h] of this.hits) if (h.ate <= agora) this.hits.delete(k)
    const h = this.hits.get(chave)
    if (!h || h.ate <= agora) this.hits.set(chave, { n: 1, ate: agora + this.janelaMs })
    else h.n++
  }
  limpa(chave: string) {
    this.hits.delete(chave)
  }
}

// ---------- HTTP ----------

function readBody(req: IncomingMessage, limit: number): Promise<string> {
  return new Promise((ok, fail) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on("data", (chunk: Buffer) => {
      size += chunk.length
      if (size > limit) {
        fail(new Falha(413, "Dados grandes demais."))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")))
    req.on("error", fail)
  })
}

async function readJson(req: IncomingMessage, limit = MAX_BODY): Promise<Record<string, unknown>> {
  if (!req.headers["content-type"]?.includes("application/json")) throw new Falha(415, "Envie JSON.")
  let data: unknown
  try {
    data = JSON.parse(await readBody(req, limit))
  } catch (error) {
    if (error instanceof Falha) throw error
    throw new Falha(400, "JSON inválido.")
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Falha(400, "Dados inválidos.")
  return data as Record<string, unknown>
}

function cookies(req: IncomingMessage): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const i = part.indexOf("=")
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim()
  }
  return out
}

const isHttps = (req: IncomingMessage) => req.headers["x-forwarded-proto"] === "https"

/** IP de quem pediu (o Nginx passa em X-Real-IP; o Node só escuta no localhost do servidor). */
const ipOf = (req: IncomingMessage) => String(req.headers["x-real-ip"] ?? req.socket.remoteAddress ?? "?")

async function tamanhoDaPasta(dir: string): Promise<number> {
  const itens = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  let total = 0
  for (const item of itens) {
    if (!item.isFile()) continue
    total += (await stat(join(item.parentPath, item.name)).catch(() => ({ size: 0 }))).size
  }
  return total
}

// ---------- serviço ----------

export type ContasOptions = {
  /** pasta de dados (o volume do Docker em produção) */
  dir: string
  isAllowedOrigin: OriginCheck
  /** código de convite do .env (CONVITE); o painel pode trocar */
  conviteEnv?: string
  /** envio de e-mail para o "Esqueci a senha" */
  smtp?: SmtpConfig
  /** endereço público do app, para o link do e-mail (APP_URL) */
  appUrl?: string
  /** troca o envio de verdade nos testes */
  mailer?: typeof sendMail
}

export function createContas({ dir, isAllowedOrigin, conviteEnv, smtp, appUrl, mailer = sendMail }: ContasOptions) {
  const arquivo = join(dir, "contas.json")
  const userDir = (id: string) => join(dir, "usuarios", id)
  const estadoPath = (id: string) => join(userDir(id), "estado.json")

  const entrar = new Limite(10, 15 * 60_000)
  const pedidos = new Limite(20, 60 * 60_000)

  // ----- contas.json: carregado uma vez; gravações em fila, atômicas -----
  let cache: Promise<Arquivo> | null = null
  let fila: Promise<unknown> = Promise.resolve()

  function carrega(): Promise<Arquivo> {
    cache ??= readFile(arquivo, "utf8")
      .then((raw) => JSON.parse(raw) as Arquivo)
      .catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return { usuarios: [] }
        cache = null
        throw error
      })
    return cache
  }

  /** Muda as contas e grava; uma mudança por vez. */
  function muda<T>(fn: (dados: Arquivo) => T | Promise<T>): Promise<T> {
    const passo = fila.then(async () => {
      const dados = await carrega()
      const resultado = await fn(dados)
      await mkdir(dir, { recursive: true })
      const tmp = `${arquivo}.${process.pid}.tmp`
      await writeFile(tmp, `${JSON.stringify(dados, null, 2)}\n`, { encoding: "utf8", mode: 0o600 })
      await rename(tmp, arquivo)
      return resultado
    })
    fila = passo.catch(() => {})
    return passo
  }

  // ----- chave das sessões -----
  let segredo: Promise<Buffer> | null = null
  function chave(): Promise<Buffer> {
    segredo ??= (async () => {
      const path = join(dir, "segredo")
      try {
        return Buffer.from((await readFile(path, "utf8")).trim(), "hex")
      } catch {
        await mkdir(dir, { recursive: true })
        const nova = randomBytes(32)
        await writeFile(path, nova.toString("hex"), { mode: 0o600, flag: "wx" }).catch(() => {})
        return Buffer.from((await readFile(path, "utf8")).trim(), "hex")
      }
    })()
    return segredo
  }

  async function assina(tipo: string, dados: Record<string, unknown>) {
    const corpo = Buffer.from(JSON.stringify(dados)).toString("base64url")
    const sig = createHmac("sha256", await chave()).update(`${tipo}:${corpo}`).digest("base64url")
    return `${corpo}.${sig}`
  }

  async function confere(tipo: string, token: string): Promise<Record<string, unknown> | null> {
    const [corpo, sig] = token.split(".")
    if (!corpo || !sig) return null
    const esperado = createHmac("sha256", await chave()).update(`${tipo}:${corpo}`).digest()
    const recebido = Buffer.from(sig, "base64url")
    if (recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) return null
    try {
      const dados = JSON.parse(Buffer.from(corpo, "base64url").toString("utf8")) as Record<string, unknown>
      return typeof dados.e === "number" && dados.e > Date.now() ? dados : null
    } catch {
      return null
    }
  }

  async function abreSessao(req: IncomingMessage, res: ServerResponse, u: Usuario) {
    const token = await assina("sessao", { u: u.id, v: u.versao, e: Date.now() + SESSAO_DIAS * 86_400_000 })
    res.setHeader(
      "Set-Cookie",
      `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSAO_DIAS * 86_400}${isHttps(req) ? "; Secure" : ""}`,
    )
  }

  function fechaSessao(req: IncomingMessage, res: ServerResponse) {
    res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps(req) ? "; Secure" : ""}`)
  }

  /** A conta da sessão (ou null): cookie válido, conta ativa e senha não trocada desde então. */
  async function userFrom(req: IncomingMessage): Promise<Usuario | null> {
    const token = cookies(req)[COOKIE]
    if (!token) return null
    const dados = await confere("sessao", token)
    if (!dados) return null
    const u = (await carrega()).usuarios.find((x) => x.id === dados.u)
    return u && u.ativo && u.versao === dados.v ? u : null
  }

  async function convite(): Promise<string> {
    const dados = await carrega()
    return dados.convite !== undefined ? dados.convite : (conviteEnv ?? "")
  }

  const mesmoTexto = (a: string, b: string) => {
    const x = Buffer.from(a)
    const y = Buffer.from(b)
    return x.length === y.length && timingSafeEqual(x, y)
  }

  function confereUnicos(dados: Arquivo, usuario: string | null, email: string | null, exceto?: string) {
    for (const u of dados.usuarios) {
      if (u.id === exceto) continue
      if (usuario && u.usuario === usuario) throw new Falha(409, "Esse nome de usuário já está em uso.")
      if (email && u.email === email) throw new Falha(409, "Esse e-mail já tem uma conta.")
    }
  }

  async function novaConta(dados: Arquivo, campos: { usuario: string; email: string; senha: string; admin: boolean }) {
    confereUnicos(dados, campos.usuario, campos.email)
    const u: Usuario = {
      id: randomBytes(6).toString("hex"),
      usuario: campos.usuario,
      email: campos.email,
      senha: await hashSenha(campos.senha),
      admin: campos.admin,
      ativo: true,
      versao: 1,
      criadoEm: new Date().toISOString(),
    }
    dados.usuarios.push(u)
    await mkdir(userDir(u.id), { recursive: true })
    return u
  }

  /** Dados de antes das contas (um usuário só) passam para a primeira conta. */
  async function herdaDadosAntigos(id: string) {
    for (const nome of ["minhas-progressoes.json", "repertorio"]) {
      await rename(join(dir, nome), join(userDir(id), nome)).catch(() => {})
    }
  }

  async function acha(identificador: string) {
    const id = identificador.trim().toLowerCase()
    const dados = await carrega()
    return dados.usuarios.find((u) => (id.includes("@") ? u.email === id : u.usuario === id)) ?? null
  }

  function allowed(req: IncomingMessage) {
    const origin = req.headers.origin
    if (!origin) return true
    try {
      return isAllowedOrigin(origin, req.headers.host ?? "")
    } catch {
      return false
    }
  }

  function baseUrl(req: IncomingMessage) {
    if (appUrl) return appUrl.replace(/\/+$/, "")
    return `${isHttps(req) ? "https" : "http"}://${req.headers.host ?? "localhost"}`
  }

  // ----- rotas -----

  async function rotaConta(req: IncomingMessage, res: ServerResponse, rota: string) {
    const method = req.method ?? "GET"

    if (rota === "status" && method === "GET") {
      const dados = await carrega()
      return sendJson(res, 200, {
        primeiraConta: dados.usuarios.length === 0,
        cadastro: Boolean(await convite()),
        email: Boolean(smtp),
      })
    }

    if (rota === "entrar" && method === "POST") {
      const body = await readJson(req)
      const identificador = typeof body.identificador === "string" ? body.identificador.trim().toLowerCase() : ""
      const senha = typeof body.senha === "string" ? body.senha : ""
      const ip = ipOf(req)
      if (entrar.bloqueado(`ip:${ip}`) || entrar.bloqueado(`id:${identificador}`))
        throw new Falha(429, "Muitas tentativas erradas. Espere 15 minutos e tente de novo.")
      const u = identificador ? await acha(identificador) : null
      const certa = await confereSenha(senha, u?.senha ?? (await SENHA_FANTASMA))
      if (!u || !certa) {
        entrar.conta(`ip:${ip}`)
        entrar.conta(`id:${identificador}`)
        throw new Falha(401, "Usuário, e-mail ou senha não conferem.")
      }
      if (!u.ativo) throw new Falha(403, "Esta conta está desativada. Fale com o administrador.")
      entrar.limpa(`id:${identificador}`)
      await muda((dados) => {
        const x = dados.usuarios.find((y) => y.id === u.id)
        if (x) x.ultimoAcesso = new Date().toISOString()
      })
      await abreSessao(req, res, u)
      return sendJson(res, 200, publica(u))
    }

    if (rota === "sair" && method === "POST") {
      fechaSessao(req, res)
      return sendJson(res, 200, { ok: true })
    }

    if (rota === "criar" && method === "POST") {
      const ip = ipOf(req)
      if (pedidos.bloqueado(`criar:${ip}`)) throw new Falha(429, "Muitas tentativas. Espere um pouco e tente de novo.")
      pedidos.conta(`criar:${ip}`)
      const body = await readJson(req)
      const codigo = await convite()
      if (!codigo) throw new Falha(403, "O cadastro está fechado. Peça para o administrador criar a sua conta.")
      if (typeof body.convite !== "string" || !mesmoTexto(body.convite.trim(), codigo))
        throw new Falha(403, "Código de convite errado.")
      const campos = { usuario: limpaUsuario(body.usuario), email: limpaEmail(body.email), senha: limpaSenha(body.senha) }
      const u = await muda(async (dados) => {
        const primeira = dados.usuarios.length === 0
        const nova = await novaConta(dados, { ...campos, admin: primeira })
        nova.ultimoAcesso = nova.criadoEm
        if (primeira) await herdaDadosAntigos(nova.id)
        return nova
      })
      await abreSessao(req, res, u)
      return sendJson(res, 201, publica(u))
    }

    if (rota === "esqueci" && method === "POST") {
      if (!smtp) throw new Falha(503, "O envio de e-mail não está ligado neste app. Peça uma senha nova ao administrador.")
      const ip = ipOf(req)
      if (pedidos.bloqueado(`esqueci:${ip}`)) throw new Falha(429, "Muitos pedidos. Espere um pouco e tente de novo.")
      pedidos.conta(`esqueci:${ip}`)
      const body = await readJson(req)
      const u = typeof body.identificador === "string" ? await acha(body.identificador) : null
      if (u?.ativo) {
        const token = await assina("redefinir", { u: u.id, v: u.versao, e: Date.now() + REDEFINIR_MIN * 60_000 })
        const link = `${baseUrl(req)}/redefinir?token=${encodeURIComponent(token)}`
        try {
          await mailer(smtp, {
            to: u.email,
            subject: "Guitarra: criar uma senha nova",
            text: [
              `Olá, ${u.usuario}.`,
              "",
              "Alguém (provavelmente você) pediu para trocar a senha da sua conta no Guitarra.",
              "Para criar uma senha nova, abra o link abaixo. Ele vale por 1 hora e funciona uma vez só:",
              "",
              link,
              "",
              "Se não foi você, ignore este e-mail: a sua senha continua a mesma.",
            ].join("\n"),
          })
        } catch (error) {
          console.error("[contas] e-mail não enviado:", (error as Error).message)
          throw new Falha(502, "Não foi possível enviar o e-mail agora. Tente de novo mais tarde ou fale com o administrador.")
        }
      }
      // mesma resposta exista ou não a conta
      return sendJson(res, 200, { ok: true })
    }

    if (rota === "redefinir" && method === "POST") {
      const body = await readJson(req)
      const dadosToken = typeof body.token === "string" ? await confere("redefinir", body.token) : null
      if (!dadosToken) throw new Falha(400, "Este link expirou ou já foi usado. Peça outro em “Esqueci a senha”.")
      const senha = limpaSenha(body.senha)
      const hash = await hashSenha(senha)
      const u = await muda((dados) => {
        const x = dados.usuarios.find((y) => y.id === dadosToken.u)
        if (!x || !x.ativo || x.versao !== dadosToken.v)
          throw new Falha(400, "Este link expirou ou já foi usado. Peça outro em “Esqueci a senha”.")
        x.senha = hash
        x.versao++
        x.ultimoAcesso = new Date().toISOString()
        return { ...x }
      })
      await abreSessao(req, res, u)
      return sendJson(res, 200, publica(u))
    }

    // daqui para baixo, só com sessão
    const eu = await userFrom(req)
    if (!eu) throw new Falha(401, "Entre na sua conta para continuar.")

    if (rota === "eu" && method === "GET") return sendJson(res, 200, publica(eu))

    if (rota === "eu" && method === "PATCH") {
      const body = await readJson(req)
      const usuario = body.usuario !== undefined ? limpaUsuario(body.usuario) : null
      const email = body.email !== undefined ? limpaEmail(body.email) : null
      const senhaNova = body.senhaNova !== undefined ? limpaSenha(body.senhaNova) : null
      // e-mail e senha protegem a conta: pedem a senha atual
      if ((email && email !== eu.email) || senhaNova) {
        const chaveLimite = `atual:${eu.id}`
        if (entrar.bloqueado(chaveLimite)) throw new Falha(429, "Muitas tentativas erradas. Espere 15 minutos.")
        if (typeof body.senhaAtual !== "string" || !(await confereSenha(body.senhaAtual, eu.senha))) {
          entrar.conta(chaveLimite)
          throw new Falha(403, "A senha atual não confere.")
        }
        entrar.limpa(chaveLimite)
      }
      const hash = senhaNova ? await hashSenha(senhaNova) : null
      const u = await muda((dados) => {
        const x = dados.usuarios.find((y) => y.id === eu.id)
        if (!x) throw new Falha(401, "Entre na sua conta para continuar.")
        confereUnicos(dados, usuario, email, x.id)
        if (usuario) x.usuario = usuario
        if (email) x.email = email
        if (hash) {
          x.senha = hash
          x.versao++
        }
        return { ...x }
      })
      // a troca de senha derruba as outras sessões; esta continua aberta
      if (hash) await abreSessao(req, res, u)
      return sendJson(res, 200, publica(u))
    }

    if (rota === "estado" && method === "GET") {
      const raw = await readFile(estadoPath(eu.id), "utf8").catch(() => "{}")
      res.statusCode = 200
      res.setHeader("Content-Type", "application/json; charset=utf-8")
      res.setHeader("Cache-Control", "no-store")
      return res.end(raw)
    }

    if (rota === "estado" && method === "PUT") {
      const body = await readJson(req, MAX_ESTADO)
      const limpo: Record<string, string> = {}
      for (const [k, v] of Object.entries(body)) {
        if (!ESTADO_CHAVE.test(k) || typeof v !== "string") throw new Falha(400, "Formato de dados inválido.")
        limpo[k] = v
      }
      await mkdir(userDir(eu.id), { recursive: true })
      const tmp = `${estadoPath(eu.id)}.${process.pid}.tmp`
      await writeFile(tmp, JSON.stringify(limpo), "utf8")
      await rename(tmp, estadoPath(eu.id))
      return sendJson(res, 200, { ok: true })
    }

    throw new Falha(404, "Endereço não encontrado.")
  }

  async function rotaAdmin(req: IncomingMessage, res: ServerResponse, partes: string[]) {
    const eu = await userFrom(req)
    if (!eu) throw new Falha(401, "Entre na sua conta para continuar.")
    if (!eu.admin) throw new Falha(403, "Só o administrador pode ver isto.")
    const method = req.method ?? "GET"
    const [recurso, id] = partes

    if (recurso === "convite" && !id) {
      if (method === "GET") {
        const dados = await carrega()
        return sendJson(res, 200, {
          convite: await convite(),
          origem: dados.convite !== undefined ? "painel" : conviteEnv ? "env" : null,
        })
      }
      if (method === "PUT") {
        const body = await readJson(req)
        const codigo = typeof body.convite === "string" ? body.convite.trim() : null
        if (codigo === null || codigo.length > 64) throw new Falha(400, "O código pode ter até 64 caracteres.")
        await muda((dados) => {
          dados.convite = codigo
        })
        return sendJson(res, 200, { convite: codigo, origem: "painel" })
      }
    }

    if (recurso === "usuarios" && !id) {
      if (method === "GET") {
        const dados = await carrega()
        const lista = await Promise.all(
          dados.usuarios.map(async (u) => ({
            ...publica(u),
            ativo: u.ativo,
            criadoEm: u.criadoEm,
            ultimoAcesso: u.ultimoAcesso ?? null,
            espaco: await tamanhoDaPasta(userDir(u.id)),
          })),
        )
        return sendJson(res, 200, lista)
      }
      if (method === "POST") {
        const body = await readJson(req)
        const campos = {
          usuario: limpaUsuario(body.usuario),
          email: limpaEmail(body.email),
          senha: limpaSenha(body.senha),
          admin: body.admin === true,
        }
        const u = await muda((dados) => novaConta(dados, campos))
        return sendJson(res, 201, publica(u))
      }
    }

    if (recurso === "usuarios" && id) {
      if (method === "PATCH") {
        const body = await readJson(req)
        const usuario = body.usuario !== undefined ? limpaUsuario(body.usuario) : null
        const email = body.email !== undefined ? limpaEmail(body.email) : null
        const hash = body.senha !== undefined ? await hashSenha(limpaSenha(body.senha)) : null
        if (id === eu.id && (body.ativo === false || body.admin === false))
          throw new Falha(400, "Você não pode desativar a própria conta nem tirar o seu acesso de administrador.")
        const u = await muda((dados) => {
          const x = dados.usuarios.find((y) => y.id === id)
          if (!x) throw new Falha(404, "Conta não encontrada.")
          confereUnicos(dados, usuario, email, x.id)
          if (usuario) x.usuario = usuario
          if (email) x.email = email
          if (hash) {
            x.senha = hash
            x.versao++
          }
          if (typeof body.ativo === "boolean" && body.ativo !== x.ativo) {
            x.ativo = body.ativo
            x.versao++
          }
          if (typeof body.admin === "boolean") x.admin = body.admin
          return { ...x }
        })
        return sendJson(res, 200, { ...publica(u), ativo: u.ativo })
      }
      if (method === "DELETE") {
        if (id === eu.id) throw new Falha(400, "Você não pode apagar a própria conta por aqui.")
        await muda((dados) => {
          const i = dados.usuarios.findIndex((y) => y.id === id)
          if (i < 0) throw new Falha(404, "Conta não encontrada.")
          dados.usuarios.splice(i, 1)
        })
        if (/^[a-f0-9]{12}$/.test(id)) await rm(userDir(id), { recursive: true, force: true })
        return sendJson(res, 200, { ok: true })
      }
    }

    throw new Falha(404, "Endereço não encontrado.")
  }

  async function handler(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const path = (req.url ?? "/").split("?")[0]
    const conta = path.startsWith("/api/conta/")
    const admin = path.startsWith("/api/admin/")
    if (!conta && !admin) return next()
    if (req.method !== "GET" && !allowed(req)) return sendJson(res, 403, { erro: "Origem não permitida." })
    try {
      if (conta) return await rotaConta(req, res, path.slice("/api/conta/".length))
      return await rotaAdmin(req, res, path.slice("/api/admin/".length).split("/").filter(Boolean))
    } catch (error) {
      if (error instanceof Falha) return sendJson(res, error.status, { erro: error.message })
      console.error("[contas]", error)
      return sendJson(res, 500, { erro: "Erro interno. Tente de novo." })
    }
  }

  return { handler, userFrom, userDir }
}
