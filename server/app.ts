/**
 * Servidor de produção (usado no Docker): entrega o app já compilado (dist/)
 * e a API. Sem dependências, só node:http.
 *
 * - /api/conta, /api/admin → server/contas.ts (login, cadastro, painel)
 * - /api/progressoes → server/dados-api.ts    } da conta que está
 * - /api/repertorio  → server/repertorio-api.ts } na sessão
 * - /healthz         → 200 "ok" (healthcheck do Docker)
 * - arquivos de dist/; /assets/* com cache longo (o nome muda a cada build)
 * - rotas do app (/solo, /progressoes/…) → index.html, quem resolve é o React Router
 */
import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import type { IncomingMessage, RequestListener, ServerResponse } from "node:http"
import { extname, join, relative, resolve, sep } from "node:path"

import { createContas } from "./contas.ts"
import { createDadosHandler, sameHost, sendJson, type OriginCheck } from "./dados-api.ts"
import type { SmtpConfig } from "./email.ts"
import { createRepertorioHandler } from "./repertorio-api.ts"

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
}

function sendText(res: ServerResponse, status: number, text: string) {
  res.statusCode = status
  res.setHeader("Content-Type", "text/plain; charset=utf-8")
  res.end(text)
}

async function fileAt(path: string) {
  try {
    const info = await stat(path)
    return info.isFile() ? info : null
  } catch {
    return null
  }
}

export type ApiOptions = {
  /** pasta de dados: contas.json, segredo e usuarios/<id>/ */
  dadosDir: string
  separadorUrl?: string
  /** código de convite inicial (CONVITE) */
  convite?: string
  smtp?: SmtpConfig
  /** endereço público, para o link do "Esqueci a senha" (APP_URL) */
  appUrl?: string
  isAllowedOrigin?: OriginCheck
}

type Next = () => void

/**
 * Toda a API: contas e, para quem está na sessão, as progressões e o
 * repertório da própria conta. Usada pelo servidor de produção e pelo Vite.
 */
export function createApiHandler({ dadosDir, separadorUrl, convite, smtp, appUrl, isAllowedOrigin = sameHost }: ApiOptions) {
  const dados = resolve(dadosDir)
  const contas = createContas({ dir: dados, isAllowedOrigin, conviteEnv: convite, smtp, appUrl })
  const porConta = new Map<string, { progressoes: ReturnType<typeof createDadosHandler>; repertorio: ReturnType<typeof createRepertorioHandler> }>()

  function handlersDe(id: string) {
    let h = porConta.get(id)
    if (!h) {
      const pasta = contas.userDir(id)
      h = {
        progressoes: createDadosHandler({ file: join(pasta, "minhas-progressoes.json"), isAllowedOrigin }),
        repertorio: createRepertorioHandler({
          dir: join(pasta, "repertorio"),
          isAllowedOrigin,
          separadorUrl,
          // o separador monta a mesma pasta de dados: o caminho vai relativo a ela
          separadorPrefix: relative(dados, join(pasta, "repertorio")).split(sep).join("/"),
        }),
      }
      porConta.set(id, h)
    }
    return h
  }

  return async (req: IncomingMessage, res: ServerResponse, next: Next) => {
    const path = (req.url ?? "/").split("?")[0]
    if (path.startsWith("/api/conta/") || path.startsWith("/api/admin/")) return contas.handler(req, res, next)
    if (path === "/api/progressoes" || path.startsWith("/api/repertorio")) {
      const eu = await contas.userFrom(req)
      if (!eu) return sendJson(res, 401, { erro: "Entre na sua conta para continuar." })
      const h = handlersDe(eu.id)
      return h.progressoes(req, res, () => void h.repertorio(req, res, next))
    }
    if (path.startsWith("/api/")) return sendJson(res, 404, { erro: "Endereço não encontrado." })
    return next()
  }
}

export function createApp({ distDir, ...api }: ApiOptions & { distDir: string }): RequestListener {
  const root = resolve(distDir)
  const apiHandler = createApiHandler(api)

  async function serveStatic(req: IncomingMessage, res: ServerResponse) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD")
      return sendText(res, 405, "Método não permitido.")
    }

    let pathname: string
    try {
      pathname = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)
    } catch {
      return sendText(res, 400, "Endereço inválido.")
    }

    // o caminho precisa continuar dentro de dist/
    let path = resolve(join(root, pathname))
    if (path !== root && !path.startsWith(root + sep)) return sendText(res, 404, "Não encontrado.")

    let info = path === root ? null : await fileAt(path)
    if (!info) {
      // arquivo com extensão que não existe é 404 de verdade (ex.: um .js de build antigo)
      if (extname(pathname)) return sendText(res, 404, "Não encontrado.")
      path = join(root, "index.html")
      info = await fileAt(path)
      if (!info) return sendText(res, 500, "Build não encontrado (falta dist/index.html).")
    }

    res.statusCode = 200
    res.setHeader("Content-Type", MIME[extname(path)] ?? "application/octet-stream")
    res.setHeader("Content-Length", info.size)
    res.setHeader(
      "Cache-Control",
      pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    )
    if (req.method === "HEAD") return res.end()
    createReadStream(path)
      .on("error", () => res.destroy())
      .pipe(res)
  }

  return (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("Referrer-Policy", "same-origin")

    if (req.url === "/healthz") return sendText(res, 200, "ok")

    apiHandler(req, res, () => {
      serveStatic(req, res).catch(() => {
        if (!res.headersSent) sendText(res, 500, "Erro interno.")
        else res.destroy()
      })
    }).catch(() => {
      if (!res.headersSent) sendJson(res, 500, { erro: "Erro interno." })
      else res.destroy()
    })
  }
}
