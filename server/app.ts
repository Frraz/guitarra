/**
 * Servidor de produção (usado no Docker): entrega o app já compilado (dist/)
 * e a API de "Minhas progressões". Sem dependências, só node:http.
 *
 * - /api/progressoes → server/dados-api.ts
 * - /api/repertorio  → server/repertorio-api.ts
 * - /healthz         → 200 "ok" (healthcheck do Docker)
 * - arquivos de dist/; /assets/* com cache longo (o nome muda a cada build)
 * - rotas do app (/solo, /progressoes/…) → index.html, quem resolve é o React Router
 */
import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import type { IncomingMessage, RequestListener, ServerResponse } from "node:http"
import { extname, join, resolve, sep } from "node:path"

import { createDadosHandler, sameHost } from "./dados-api.ts"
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

export function createApp({
  distDir,
  dadosFile,
  repertorioDir,
  separadorUrl,
}: {
  distDir: string
  dadosFile: string
  repertorioDir: string
  separadorUrl?: string
}): RequestListener {
  const root = resolve(distDir)
  const api = createDadosHandler({ file: dadosFile, isAllowedOrigin: sameHost })
  const repertorio = createRepertorioHandler({ dir: repertorioDir, isAllowedOrigin: sameHost, separadorUrl })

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

    api(req, res, () => {
      repertorio(req, res, () => {
        serveStatic(req, res).catch(() => {
          if (!res.headersSent) sendText(res, 500, "Erro interno.")
          else res.destroy()
        })
      }).catch(() => res.destroy())
    }).catch(() => res.destroy())
  }
}
