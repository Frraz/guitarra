/**
 * API do Repertório: músicas (JSON), a gravação de cada uma e as faixas
 * separadas pelo Demucs. Usada pelo plugin do Vite (app local) e pelo servidor
 * de produção (server/prod.ts). Sem dependências, só node:*.
 *
 *   GET    /api/repertorio                    → resumos de todas as músicas
 *   GET    /api/repertorio/:id                → música
 *   PUT    /api/repertorio/:id                → grava (validada antes)
 *   DELETE /api/repertorio/:id                → apaga a música e os áudios
 *   GET    /api/repertorio/:id/audio          → gravação original
 *   PUT    /api/repertorio/:id/audio          → envia a gravação (corpo = bytes do arquivo)
 *   DELETE /api/repertorio/:id/audio          → apaga a gravação e as faixas
 *   GET    /api/repertorio/:id/faixas/:stem   → faixa separada (mp3)
 *   POST   /api/repertorio/:id/separar        → pede a separação ao serviço "separador"
 *   GET    /api/repertorio/:id/fonte          → arquivo do Guitar Pro de onde a tab foi importada
 *   PUT    /api/repertorio/:id/fonte          → guarda esse arquivo (para trocar de pista depois)
 *   GET    /api/repertorio/:id/separar        → andamento da separação
 *
 * Pastas (dentro de `dir`):
 *   <id>.json
 *   audio/<id>/original.<ext>
 *   audio/<id>/faixas/<stem>.mp3
 *   audio/<id>/separacao.json   (escrito pelo separador)
 *   fontes/<id>                 (arquivo do Guitar Pro/MusicXML original)
 */
import { createReadStream, createWriteStream } from "node:fs"
import { mkdir, readdir, readFile, rename, rm, stat, unlink, writeFile } from "node:fs/promises"
import type { IncomingMessage, ServerResponse } from "node:http"
import { join } from "node:path"
import { pipeline } from "node:stream/promises"
import { Transform } from "node:stream"

import { ID_RE, parseSong, V_STEMS } from "../src/features/repertorio/validation.ts"
import { sendJson, type OriginCheck } from "./dados-api.ts"

export const REPERTORIO_ROUTE = "/api/repertorio"
const MAX_JSON = 4 * 1024 * 1024
export const MAX_AUDIO = 60 * 1024 * 1024
export const MAX_FONTE = 20 * 1024 * 1024

const AUDIO_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
  flac: "audio/flac",
  webm: "audio/webm",
}

/** Descobre o formato pelos primeiros bytes (não confia na extensão nem no Content-Type). */
export function sniffAudio(head: Buffer): string | null {
  const ascii = (from: number, to: number) => head.subarray(from, to).toString("latin1")
  if (ascii(0, 3) === "ID3") return "mp3"
  if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0 && (head[1] & 0x06) !== 0) return "mp3"
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "wav"
  if (ascii(0, 4) === "fLaC") return "flac"
  if (ascii(0, 4) === "OggS") return ascii(28, 36) === "OpusHead" ? "opus" : "ogg"
  if (ascii(4, 8) === "ftyp") return "m4a"
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return "webm"
  return null
}

/** Arquivo de tablatura: Guitar Pro 3–5, GPX, GP 7+ / MXL (zip) ou MusicXML. */
export function sniffScore(head: Buffer): boolean {
  const ascii = (from: number, to: number) => head.subarray(from, to).toString("latin1")
  if (ascii(1, 15) === "FICHIER GUITAR") return true // .gp3 .gp4 .gp5 (e GUITARE, do 1 e 2)
  if (ascii(0, 4) === "BCFZ" || ascii(0, 4) === "BCFS") return true // .gpx
  if (ascii(0, 4) === "PK\x03\x04") return true // .gp (7+) e .mxl
  const text = head.toString("utf8").replace(/^\uFEFF/, "").trimStart()
  return text.startsWith("<?xml") || text.startsWith("<score-partwise") || text.startsWith("<score-timewise")
}

function readJsonBody(req: IncomingMessage): Promise<string> {
  return new Promise((ok, reject) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on("data", (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_JSON) {
        reject(Object.assign(new Error("Música grande demais."), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
  })
}

async function exists(path: string) {
  try {
    return await stat(path)
  } catch {
    return null
  }
}

/** Envia um arquivo com Range (o navegador pode pedir pedaços) e cache por ETag. */
async function sendFile(req: IncomingMessage, res: ServerResponse, path: string, mime: string) {
  const info = await exists(path)
  if (!info?.isFile()) return sendJson(res, 404, { erro: "Arquivo não encontrado." })
  const etag = `"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`
  res.setHeader("ETag", etag)
  res.setHeader("Cache-Control", "no-cache")
  res.setHeader("Accept-Ranges", "bytes")
  res.setHeader("Content-Type", mime)
  if (req.headers["if-none-match"] === etag) {
    res.statusCode = 304
    return res.end()
  }
  let start = 0
  let end = info.size - 1
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "")
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1])
      if (range[2]) end = Math.min(end, Number(range[2]))
    } else {
      start = Math.max(0, info.size - Number(range[2]))
    }
    if (start > end || start >= info.size) {
      res.statusCode = 416
      res.setHeader("Content-Range", `bytes */${info.size}`)
      return res.end()
    }
    res.statusCode = 206
    res.setHeader("Content-Range", `bytes ${start}-${end}/${info.size}`)
  } else {
    res.statusCode = 200
  }
  res.setHeader("Content-Length", end - start + 1)
  if (req.method === "HEAD") return res.end()
  await pipeline(createReadStream(path, { start, end }), res).catch(() => res.destroy())
}

export type SeparadorStatus = {
  state: "idle" | "queued" | "running" | "done" | "error"
  progress?: number
  error?: string
  stems?: string[]
  /** o serviço respondeu agora (só vem quando a separação ainda não foi pedida) */
  online?: boolean
}

export function createRepertorioHandler({
  dir,
  isAllowedOrigin,
  separadorUrl,
  separadorPrefix = "repertorio",
}: {
  dir: string
  isAllowedOrigin: OriginCheck
  /** endereço do serviço de separação de faixas (Demucs) */
  separadorUrl?: string
  /** caminho desta pasta visto pelo separador (relativo à pasta de dados que ele monta) */
  separadorPrefix?: string
}) {
  const songPath = (id: string) => join(dir, `${id}.json`)
  const audioDir = (id: string) => join(dir, "audio", id)
  const stemsDir = (id: string) => join(audioDir(id), "faixas")
  const statusPath = (id: string) => join(audioDir(id), "separacao.json")
  const sourcePath = (id: string) => join(dir, "fontes", id)

  async function originalAudio(id: string): Promise<{ path: string; ext: string } | null> {
    const files = await readdir(audioDir(id)).catch(() => [] as string[])
    const file = files.find((f) => f.startsWith("original."))
    return file ? { path: join(audioDir(id), file), ext: file.slice("original.".length) } : null
  }

  async function list() {
    const files = await readdir(dir).catch(() => [] as string[])
    const out = []
    for (const file of files) {
      if (!file.endsWith(".json")) continue
      try {
        const song = parseSong(JSON.parse(await readFile(join(dir, file), "utf8")))
        out.push({
          id: song.id,
          title: song.title,
          artist: song.artist,
          measures: song.measures.length,
          sections: song.measures.flatMap((m) => (m.sec ? [m.sec] : [])),
          bpm: song.bpm,
          audio: song.audio?.kind,
          stems: Boolean(song.audio?.kind === "file" && song.audio.stems?.length),
          updatedAt: song.updatedAt,
        })
      } catch {
        // arquivo corrompido não derruba a lista
      }
    }
    out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    return out
  }

  async function save(id: string, data: unknown) {
    const song = parseSong(data)
    if (song.id !== id) throw Object.assign(new Error("O id da música não confere com o endereço."), { status: 400 })
    await mkdir(dir, { recursive: true })
    const tmp = `${songPath(id)}.${process.pid}.tmp`
    await writeFile(tmp, `${JSON.stringify(song)}\n`, "utf8")
    await rename(tmp, songPath(id))
    return song
  }

  async function clearStems(id: string) {
    await rm(stemsDir(id), { recursive: true, force: true })
    await rm(statusPath(id), { force: true })
  }

  /** Grava o corpo da requisição como a gravação da música, conferindo o formato. */
  async function receiveAudio(id: string, req: IncomingMessage) {
    const declared = Number(req.headers["content-length"] ?? 0)
    if (declared > MAX_AUDIO)
      throw Object.assign(new Error(`Arquivo grande demais (máximo ${MAX_AUDIO / 1024 / 1024} MB).`), { status: 413 })
    await mkdir(audioDir(id), { recursive: true })
    const tmp = join(audioDir(id), `upload.${process.pid}.${Date.now()}.tmp`)
    let size = 0
    let head = Buffer.alloc(0)
    const guard = new Transform({
      transform(chunk: Buffer, _enc, done) {
        size += chunk.length
        if (size > MAX_AUDIO)
          return done(Object.assign(new Error(`Arquivo grande demais (máximo ${MAX_AUDIO / 1024 / 1024} MB).`), { status: 413 }))
        if (head.length < 64) head = Buffer.concat([head, chunk.subarray(0, 64 - head.length)])
        done(null, chunk)
      },
    })
    try {
      await pipeline(req, guard, createWriteStream(tmp))
      const ext = sniffAudio(head)
      if (!ext) throw Object.assign(new Error("Formato não reconhecido. Use mp3, m4a, ogg, opus, wav, flac ou webm."), { status: 415 })
      const old = await originalAudio(id)
      if (old) await unlink(old.path).catch(() => {})
      await rename(tmp, join(audioDir(id), `original.${ext}`))
      await clearStems(id)
      return { ext, size }
    } finally {
      await rm(tmp, { force: true })
    }
  }

  async function receiveSource(id: string, req: IncomingMessage) {
    const tooBig = () => Object.assign(new Error(`Arquivo grande demais (máximo ${MAX_FONTE / 1024 / 1024} MB).`), { status: 413 })
    if (Number(req.headers["content-length"] ?? 0) > MAX_FONTE) throw tooBig()
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of req as AsyncIterable<Buffer>) {
      size += chunk.length
      if (size > MAX_FONTE) {
        req.destroy()
        throw tooBig()
      }
      chunks.push(chunk)
    }
    const data = Buffer.concat(chunks)
    if (!sniffScore(data.subarray(0, 64)))
      throw Object.assign(new Error("Não parece um arquivo do Guitar Pro nem MusicXML."), { status: 415 })
    await mkdir(join(dir, "fontes"), { recursive: true })
    const tmp = `${sourcePath(id)}.${process.pid}.tmp`
    await writeFile(tmp, data)
    await rename(tmp, sourcePath(id))
    return { size }
  }

  async function separationStatus(id: string): Promise<SeparadorStatus> {
    let status: SeparadorStatus = { state: "idle" }
    try {
      status = JSON.parse(await readFile(statusPath(id), "utf8")) as SeparadorStatus
    } catch {
      // sem arquivo: nunca pedida
    }
    const files = await readdir(stemsDir(id)).catch(() => [] as string[])
    const stems = V_STEMS.filter((s) => files.includes(`${s}.mp3`))
    if (status.state === "done" || (status.state === "idle" && stems.length)) return { state: "done", stems }
    if (status.state === "idle" || status.state === "error") return { ...status, online: await separadorOnline(separadorUrl) }
    return status
  }

  async function requestSeparation(id: string) {
    if (!separadorUrl)
      throw Object.assign(new Error("O serviço de separação não está configurado."), { status: 503 })
    const audio = await originalAudio(id)
    if (!audio) throw Object.assign(new Error("Envie a gravação antes de separar as faixas."), { status: 409 })
    let res: Response
    try {
      res = await fetch(`${separadorUrl}/separar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, input: `${separadorPrefix}/audio/${id}/original.${audio.ext}` }),
        signal: AbortSignal.timeout(5000),
      })
    } catch {
      throw Object.assign(
        new Error("O separador de faixas está desligado. No servidor: docker compose up -d separador."),
        { status: 503 },
      )
    }
    const body = (await res.json().catch(() => ({}))) as { erro?: string }
    if (!res.ok) throw Object.assign(new Error(body.erro ?? `Separador respondeu ${res.status}.`), { status: 502 })
    // o próprio separador grava "na fila" antes de responder (e depois o andamento)
    return { state: "queued", progress: 0 } satisfies SeparadorStatus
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

  const methodNotAllowed = (res: ServerResponse, allow: string) => {
    res.setHeader("Allow", allow)
    return sendJson(res, 405, { erro: "Método não permitido." })
  }

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = (req.url ?? "").split("?")[0]
    if (path !== REPERTORIO_ROUTE && !path.startsWith(`${REPERTORIO_ROUTE}/`)) return next()
    if (!allowed(req)) return sendJson(res, 403, { erro: "Origem não permitida." })

    const parts = path.slice(REPERTORIO_ROUTE.length).split("/").filter(Boolean)
    const [id, sub, extra] = parts
    if (id !== undefined && !ID_RE.test(id)) return sendJson(res, 404, { erro: "Música não encontrada." })
    const method = req.method ?? "GET"

    try {
      // lista
      if (!id) {
        if (method !== "GET") return methodNotAllowed(res, "GET")
        return sendJson(res, 200, await list())
      }

      // música
      if (!sub) {
        if (method === "GET") {
          const raw = await readFile(songPath(id), "utf8").catch(() => null)
          if (raw === null) return sendJson(res, 404, { erro: "Música não encontrada." })
          return sendJson(res, 200, parseSong(JSON.parse(raw)))
        }
        if (method === "PUT") {
          if (!req.headers["content-type"]?.includes("application/json")) return sendJson(res, 415, { erro: "Envie JSON." })
          let data: unknown
          try {
            data = JSON.parse(await readJsonBody(req))
          } catch (error) {
            if ((error as { status?: number }).status) throw error
            return sendJson(res, 400, { erro: "JSON inválido." })
          }
          try {
            return sendJson(res, 200, await save(id, data))
          } catch (error) {
            return sendJson(res, (error as { status?: number }).status ?? 400, { erro: (error as Error).message })
          }
        }
        if (method === "DELETE") {
          await rm(songPath(id), { force: true })
          await rm(audioDir(id), { recursive: true, force: true })
          await rm(sourcePath(id), { force: true })
          return sendJson(res, 200, { ok: true })
        }
        return methodNotAllowed(res, "GET, PUT, DELETE")
      }

      if (sub === "fonte" && !extra) {
        if (method === "GET" || method === "HEAD") {
          if (!(await exists(sourcePath(id)))) return sendJson(res, 404, { erro: "O arquivo original desta música não foi guardado." })
          return await sendFile(req, res, sourcePath(id), "application/octet-stream")
        }
        if (method === "PUT") {
          if (!(await exists(songPath(id)))) return sendJson(res, 404, { erro: "Salve a música antes de enviar o arquivo." })
          return sendJson(res, 200, await receiveSource(id, req))
        }
        return methodNotAllowed(res, "GET, PUT")
      }

      if (sub === "audio" && !extra) {
        if (method === "GET" || method === "HEAD") {
          const audio = await originalAudio(id)
          if (!audio) return sendJson(res, 404, { erro: "Esta música ainda não tem gravação." })
          return await sendFile(req, res, audio.path, AUDIO_MIME[audio.ext] ?? "application/octet-stream")
        }
        if (method === "PUT") {
          if (!(await exists(songPath(id)))) return sendJson(res, 404, { erro: "Salve a música antes de enviar a gravação." })
          return sendJson(res, 200, await receiveAudio(id, req))
        }
        if (method === "DELETE") {
          await rm(audioDir(id), { recursive: true, force: true })
          return sendJson(res, 200, { ok: true })
        }
        return methodNotAllowed(res, "GET, PUT, DELETE")
      }

      if (sub === "faixas" && extra) {
        const stem = extra.replace(/\.mp3$/, "")
        if (!V_STEMS.includes(stem as never)) return sendJson(res, 404, { erro: "Faixa não encontrada." })
        if (method !== "GET" && method !== "HEAD") return methodNotAllowed(res, "GET")
        return await sendFile(req, res, join(stemsDir(id), `${stem}.mp3`), "audio/mpeg")
      }

      if (sub === "separar" && !extra) {
        if (method === "GET") return sendJson(res, 200, await separationStatus(id))
        if (method === "POST") return sendJson(res, 202, await requestSeparation(id))
        return methodNotAllowed(res, "GET, POST")
      }

      return sendJson(res, 404, { erro: "Endereço não encontrado." })
    } catch (error) {
      const status = (error as { status?: number }).status
      if (status) return sendJson(res, status, { erro: (error as Error).message })
      return sendJson(res, 500, { erro: `Não foi possível acessar os arquivos: ${(error as Error).message}` })
    }
  }
}

/** Confere se o separador está no ar (para a tela avisar antes de o usuário clicar). */
export async function separadorOnline(url: string | undefined): Promise<boolean> {
  if (!url) return false
  try {
    const res = await fetch(`${url}/saude`, { signal: AbortSignal.timeout(1500) })
    return res.ok
  } catch {
    return false
  }
}

