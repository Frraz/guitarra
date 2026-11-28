/**
 * API que guarda "Minhas progressões" num arquivo JSON. Usada pelo plugin do
 * Vite (app local) e pelo servidor de produção (server/prod.ts).
 *
 *   GET /api/progressoes  → lista salva ([] se o arquivo ainda não existe)
 *   PUT /api/progressoes  → substitui a lista (validada antes de gravar)
 *
 * A gravação é atômica: escreve num arquivo temporário e renomeia.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import type { IncomingMessage, ServerResponse } from "node:http"
import { dirname } from "node:path"

import { parseStoredProgressions } from "../src/features/progressions/validation.ts"

export const ROUTE = "/api/progressoes"
const MAX_BODY = 1024 * 1024

export type OriginCheck = (origin: string, host: string) => boolean

export function sendJson(res: ServerResponse, status: number, body: unknown) {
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

/** Local: só o próprio app em localhost (barra DNS rebinding). */
export const localhostOnly: OriginCheck = (origin, host) => {
  const { hostname, port } = new URL(origin)
  return (hostname === "localhost" || hostname === "127.0.0.1") && host.endsWith(`:${port}`)
}

/** Produção: a página precisa vir do mesmo endereço que recebeu o pedido. */
export const sameHost: OriginCheck = (origin, host) => new URL(origin).host === host

export function createDadosHandler({ file, isAllowedOrigin }: { file: string; isAllowedOrigin: OriginCheck }) {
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

  function allowed(req: IncomingMessage) {
    const origin = req.headers.origin
    if (!origin) return true
    try {
      return isAllowedOrigin(origin, req.headers.host ?? "")
    } catch {
      return false
    }
  }

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url || req.url.split("?")[0] !== ROUTE) return next()
    if (!allowed(req)) return sendJson(res, 403, { erro: "Origem não permitida." })
    try {
      if (req.method === "GET") return sendJson(res, 200, await load())
      if (req.method === "PUT") {
        if (!req.headers["content-type"]?.includes("application/json")) {
          return sendJson(res, 415, { erro: "Envie JSON." })
        }
        const body = await readBody(req)
        let data: unknown
        try {
          data = JSON.parse(body)
        } catch {
          return sendJson(res, 400, { erro: "JSON inválido." })
        }
        try {
          return sendJson(res, 200, await save(data))
        } catch (error) {
          return sendJson(res, 400, { erro: (error as Error).message })
        }
      }
      res.setHeader("Allow", "GET, PUT")
      return sendJson(res, 405, { erro: "Método não permitido." })
    } catch (error) {
      return sendJson(res, 500, { erro: `Não foi possível acessar o arquivo: ${(error as Error).message}` })
    }
  }
}
