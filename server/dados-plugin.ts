/**
 * Plugin do Vite que guarda "Minhas progressões" num arquivo do projeto
 * (dados/minhas-progressoes.json), tanto no `vite` (dev) quanto no `vite preview`.
 *
 *   GET /api/progressoes  → lista salva ([] se o arquivo ainda não existe)
 *   PUT /api/progressoes  → substitui a lista (validada antes de gravar)
 *
 * A gravação é atômica: escreve num arquivo temporário e renomeia.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import type { IncomingMessage, ServerResponse } from "node:http"
import { dirname, resolve } from "node:path"
import type { Plugin } from "vite"

import { parseStoredProgressions } from "../src/features/progressions/validation.ts"

const ROUTE = "/api/progressoes"
const MAX_BODY = 1024 * 1024

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader("Content-Type", "application/json; charset=utf-8")
  res.setHeader("Cache-Control", "no-store")
  res.end(JSON.stringify(body))
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((ok, reject) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on("data", (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error("Arquivo grande demais."))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
  })
}

/** Só aceita chamadas vindas do próprio app (mesma origem, localhost). */
function sameOrigin(req: IncomingMessage) {
  const origin = req.headers.origin
  if (!origin) return true
  try {
    const { hostname, port } = new URL(origin)
    const host = req.headers.host ?? ""
    return (hostname === "localhost" || hostname === "127.0.0.1") && host.endsWith(`:${port}`)
  } catch {
    return false
  }
}

export function dadosPlugin(projectRoot: string): Plugin {
  const file = resolve(projectRoot, "dados/minhas-progressoes.json")

  async function load() {
    try {
      return parseStoredProgressions(JSON.parse(await readFile(file, "utf8")))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
      throw error
    }
  }

  async function save(data: unknown) {
    const list = parseStoredProgressions(data)
    await mkdir(dirname(file), { recursive: true })
    const tmp = `${file}.${process.pid}.tmp`
    await writeFile(tmp, `${JSON.stringify(list, null, 2)}\n`, "utf8")
    await rename(tmp, file)
    return list
  }

  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url || req.url.split("?")[0] !== ROUTE) return next()
    if (!sameOrigin(req)) return send(res, 403, { erro: "Origem não permitida." })
    try {
      if (req.method === "GET") return send(res, 200, await load())
      if (req.method === "PUT") {
        if (!req.headers["content-type"]?.includes("application/json")) {
          return send(res, 415, { erro: "Envie JSON." })
        }
        const body = await readBody(req)
        let data: unknown
        try {
          data = JSON.parse(body)
        } catch {
          return send(res, 400, { erro: "JSON inválido." })
        }
        try {
          return send(res, 200, await save(data))
        } catch (error) {
          return send(res, 400, { erro: (error as Error).message })
        }
      }
      res.setHeader("Allow", "GET, PUT")
      return send(res, 405, { erro: "Método não permitido." })
    } catch (error) {
      return send(res, 500, { erro: `Não foi possível acessar o arquivo: ${(error as Error).message}` })
    }
  }

  return {
    name: "guitarra-dados",
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}
