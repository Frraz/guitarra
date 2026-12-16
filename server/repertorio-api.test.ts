import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises"
import { createServer, request, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { sameHost } from "./dados-api.ts"
import { createRepertorioHandler, sniffAudio, sniffScore } from "./repertorio-api.ts"

let dir: string
let server: Server
let port: number
let separador: Server
let separadorPort: number
const pedidos: unknown[] = []

function call(
  path: string,
  { method = "GET", headers = {}, body }: { method?: string; headers?: Record<string, string>; body?: string | Buffer } = {},
) {
  return new Promise<{ status: number; headers: Record<string, unknown>; body: Buffer }>((ok, fail) => {
    const req = request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
      const chunks: Buffer[] = []
      res.on("data", (c: Buffer) => chunks.push(c))
      res.on("end", () => ok({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }))
    })
    req.on("error", fail)
    req.end(body)
  })
}
const json = (r: { body: Buffer }) => JSON.parse(r.body.toString("utf8"))

const song = {
  id: "riff-teste",
  title: "Riff de teste",
  tuning: [40, 45, 50, 55, 59, 64],
  capo: 0,
  bpm: 100,
  ts: [4, 4],
  measures: [{ sec: "Intro", beats: [{ d: 4, n: [{ s: 0, f: 3 }] }, { d: 2, dot: true, n: [] }] }],
  createdAt: "2026-12-15T10:00:00.000Z",
  updatedAt: "2026-12-15T10:00:00.000Z",
}

const MP3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(200, 7)])
const GP5 = Buffer.concat([Buffer.from("\x18FICHIER GUITAR PRO v5.00", "latin1"), Buffer.alloc(300, 3)])

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "guitarra-rep-"))
  // separador falso: aceita o pedido e escreve o andamento, como o de verdade
  separador = createServer((req, res) => {
    let body = ""
    req.on("data", (c) => (body += c))
    req.on("end", () => {
      if (req.url === "/saude") return res.end("ok")
      pedidos.push(JSON.parse(body))
      res.statusCode = 202
      res.setHeader("Content-Type", "application/json")
      res.end("{}")
    })
  })
  await new Promise<void>((ok) => separador.listen(0, "127.0.0.1", ok))
  separadorPort = (separador.address() as AddressInfo).port

  const handler = createRepertorioHandler({
    dir: join(dir, "repertorio"),
    isAllowedOrigin: sameHost,
    separadorUrl: `http://127.0.0.1:${separadorPort}`,
  })
  server = createServer((req, res) => {
    handler(req, res, () => {
      res.statusCode = 418
      res.end()
    })
  })
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok))
  port = (server.address() as AddressInfo).port
})

afterAll(async () => {
  await new Promise((ok) => server.close(ok))
  await new Promise((ok) => separador.close(ok))
  await rm(dir, { recursive: true, force: true })
})

const put = (path: string, data: unknown) =>
  call(path, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })

describe("API do repertório", () => {
  it("começa com a lista vazia e não intercepta outras rotas", async () => {
    expect(json(await call("/api/repertorio"))).toEqual([])
    expect((await call("/api/outra")).status).toBe(418)
  })

  it("grava, lê e lista a música", async () => {
    const saved = await put("/api/repertorio/riff-teste", song)
    expect(saved.status).toBe(200)
    expect(json(await call("/api/repertorio/riff-teste")).measures[0].sec).toBe("Intro")
    const list = json(await call("/api/repertorio"))
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: "riff-teste", sections: ["Intro"], measures: 1, stems: false })
  })

  it("recusa dados inválidos e id diferente do endereço", async () => {
    const bad = await put("/api/repertorio/riff-teste", { ...song, measures: [{ beats: [{ d: 3, n: [] }] }] })
    expect(bad.status).toBe(400)
    expect(json(bad).erro).toContain("figura")
    expect((await put("/api/repertorio/outro-id", song)).status).toBe(400)
    expect((await call("/api/repertorio/x", { method: "PUT", body: "{}" })).status).toBe(415)
  })

  it("não deixa sair da pasta nem usar ids estranhos", async () => {
    for (const path of ["/api/repertorio/..%2F..%2Fsegredo", "/api/repertorio/ABC", "/api/repertorio/a.b"]) {
      expect((await call(path)).status).toBe(404)
    }
    expect((await call("/api/repertorio/riff-teste/faixas/..%2Foriginal")).status).toBe(404)
  })

  it("bloqueia origem de outro site", async () => {
    const res = await call("/api/repertorio", { headers: { Origin: "https://malicioso.com", Host: "guitarra.exemplo" } })
    expect(res.status).toBe(403)
  })

  it("recebe a gravação, confere o formato e entrega com Range", async () => {
    const notAudio = await call("/api/repertorio/riff-teste/audio", { method: "PUT", body: Buffer.from("isso não é áudio") })
    expect(notAudio.status).toBe(415)

    const up = await call("/api/repertorio/riff-teste/audio", { method: "PUT", body: MP3 })
    expect(up.status).toBe(200)
    expect(json(up)).toEqual({ ext: "mp3", size: MP3.length })

    const full = await call("/api/repertorio/riff-teste/audio")
    expect(full.status).toBe(200)
    expect(full.headers["content-type"]).toBe("audio/mpeg")
    expect(full.body.equals(MP3)).toBe(true)

    const part = await call("/api/repertorio/riff-teste/audio", { headers: { Range: "bytes=0-2" } })
    expect(part.status).toBe(206)
    expect(part.body.toString()).toBe("ID3")

    const cached = await call("/api/repertorio/riff-teste/audio", { headers: { "If-None-Match": String(full.headers.etag) } })
    expect(cached.status).toBe(304)
  })

  it("só aceita gravação de música salva", async () => {
    expect((await call("/api/repertorio/nao-existe/audio", { method: "PUT", body: MP3 })).status).toBe(404)
  })

  it("pede a separação ao serviço e mostra as faixas prontas", async () => {
    const idle = json(await call("/api/repertorio/riff-teste/separar"))
    expect(idle).toMatchObject({ state: "idle", online: true })

    const asked = await call("/api/repertorio/riff-teste/separar", { method: "POST" })
    expect(asked.status).toBe(202)
    expect(pedidos.at(-1)).toEqual({ id: "riff-teste", input: "repertorio/audio/riff-teste/original.mp3" })

    // o separador terminou: escreve as faixas e o andamento
    const faixas = join(dir, "repertorio/audio/riff-teste/faixas")
    await mkdir(faixas, { recursive: true })
    await writeFile(join(faixas, "guitar.mp3"), MP3)
    await writeFile(join(faixas, "drums.mp3"), MP3)
    await writeFile(join(dir, "repertorio/audio/riff-teste/separacao.json"), JSON.stringify({ state: "done", progress: 1 }))

    expect(json(await call("/api/repertorio/riff-teste/separar"))).toEqual({ state: "done", stems: ["guitar", "drums"] })
    const stem = await call("/api/repertorio/riff-teste/faixas/guitar.mp3")
    expect(stem.status).toBe(200)
    expect(stem.body.equals(MP3)).toBe(true)
    expect((await call("/api/repertorio/riff-teste/faixas/baixo.mp3")).status).toBe(404)
  })

  it("trocar a gravação apaga as faixas antigas", async () => {
    await call("/api/repertorio/riff-teste/audio", { method: "PUT", body: MP3 })
    const status = json(await call("/api/repertorio/riff-teste/separar"))
    expect(status.state).toBe("idle")
    await expect(stat(join(dir, "repertorio/audio/riff-teste/faixas"))).rejects.toThrow()
  })

  it("guarda o arquivo do Guitar Pro para trocar de pista depois", async () => {
    expect((await call("/api/repertorio/outra/fonte", { method: "PUT", body: GP5 })).status).toBe(404)
    expect((await call("/api/repertorio/riff-teste/fonte")).status).toBe(404)
    const bad = await call("/api/repertorio/riff-teste/fonte", { method: "PUT", body: Buffer.from("<html>oi</html>") })
    expect(bad.status).toBe(415)
    expect((await call("/api/repertorio/riff-teste/fonte", { method: "PUT", body: GP5 })).status).toBe(200)
    const back = await call("/api/repertorio/riff-teste/fonte")
    expect(back.status).toBe(200)
    expect(back.body.equals(GP5)).toBe(true)
    // apagar só a gravação não leva junto o arquivo da tab
    await call("/api/repertorio/riff-teste/audio", { method: "DELETE" })
    expect((await call("/api/repertorio/riff-teste/fonte")).status).toBe(200)
    await call("/api/repertorio/riff-teste/audio", { method: "PUT", body: MP3 })
  })

  it("aceita a origem da tab no JSON e recusa uma origem inválida", async () => {
    const source = { kind: "gp", name: "musica.gp5", track: 1, trackName: "Guitarra 2", from: 1, to: 1 }
    expect(json(await put("/api/repertorio/riff-teste", { ...song, source })).source).toEqual(source)
    expect((await put("/api/repertorio/riff-teste", { ...song, source: { ...source, to: 0 } })).status).toBe(400)
  })

  it("apaga a música junto com os áudios", async () => {
    expect((await call("/api/repertorio/riff-teste", { method: "DELETE" })).status).toBe(200)
    expect((await call("/api/repertorio/riff-teste")).status).toBe(404)
    await expect(readFile(join(dir, "repertorio/audio/riff-teste/original.mp3"))).rejects.toThrow()
    await expect(readFile(join(dir, "repertorio/fontes/riff-teste"))).rejects.toThrow()
  })
})

describe("API do repertório: separador desligado", () => {
  it("explica como ligar", async () => {
    const off = createRepertorioHandler({
      dir: join(dir, "repertorio"),
      isAllowedOrigin: sameHost,
      separadorUrl: "http://127.0.0.1:1",
    })
    await put("/api/repertorio/riff-teste", song)
    await call("/api/repertorio/riff-teste/audio", { method: "PUT", body: MP3 })
    const s = createServer((req, res) => void off(req, res, () => res.end()))
    await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok))
    const p = (s.address() as AddressInfo).port
    const res = await fetch(`http://127.0.0.1:${p}/api/repertorio/riff-teste/separar`, { method: "POST" })
    expect(res.status).toBe(503)
    expect(((await res.json()) as { erro: string }).erro).toContain("docker compose up -d separador")
    await new Promise((ok) => s.close(ok))
  })
})

describe("sniffAudio", () => {
  it("reconhece os formatos pelos bytes", () => {
    expect(sniffAudio(Buffer.from("ID3abc"))).toBe("mp3")
    expect(sniffAudio(Buffer.from([0xff, 0xfb, 0x90, 0x00]))).toBe("mp3")
    expect(sniffAudio(Buffer.from("RIFF\0\0\0\0WAVEfmt "))).toBe("wav")
    expect(sniffAudio(Buffer.from("fLaC"))).toBe("flac")
    expect(sniffAudio(Buffer.from("\0\0\0\x20ftypM4A "))).toBe("m4a")
    expect(sniffAudio(Buffer.from("<html>"))).toBeNull()
  })
})

describe("sniffScore", () => {
  it("reconhece arquivos de tablatura pelos bytes", () => {
    expect(sniffScore(GP5)).toBe(true)
    expect(sniffScore(Buffer.from("BCFZ...."))).toBe(true)
    expect(sniffScore(Buffer.from("PK\x03\x04...."))).toBe(true)
    expect(sniffScore(Buffer.from('\uFEFF<?xml version="1.0"?><score-partwise>'))).toBe(true)
    expect(sniffScore(Buffer.from("ID3abc"))).toBe(false)
  })
})
