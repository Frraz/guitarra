import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { createServer, request, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { createApp } from "./app.ts"
import { localhostOnly, sameHost } from "./dados-api.ts"

let dir: string
let server: Server
let port: number
let sessao: string
let contaId: string

/** http.request cru: o fetch não deixa mandar Host/Origin nem caminhos com "..". */
function call(
  path: string,
  { method = "GET", headers = {}, body }: { method?: string; headers?: Record<string, string>; body?: string } = {},
) {
  return new Promise<{ status: number; headers: Record<string, unknown>; body: string }>((ok, fail) => {
    const req = request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
      let data = ""
      res.setEncoding("utf8")
      res.on("data", (chunk: string) => (data += chunk))
      res.on("end", () => ok({ status: res.statusCode ?? 0, headers: res.headers, body: data }))
    })
    req.on("error", fail)
    req.end(body)
  })
}

const progression = {
  id: "minha-teste",
  title: "Teste",
  tuning: "padrao",
  measures: [["C"], ["G"]],
  patternId: "acorde",
  bpm: { start: 60, goal: 90 },
}

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "guitarra-"))
  await mkdir(join(dir, "dist/assets"), { recursive: true })
  await writeFile(join(dir, "dist/index.html"), "<!doctype html><title>Guitarra</title>")
  await writeFile(join(dir, "dist/assets/app-abc.js"), "console.log(1)")
  await writeFile(join(dir, "segredo.txt"), "não pode vazar")
  server = createServer(createApp({ distDir: join(dir, "dist"), dadosDir: join(dir, "dados"), convite: "abc" }))
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok))
  port = (server.address() as AddressInfo).port
  // primeira conta (vira administradora); o cookie dela vai nas chamadas da API
  const res = await call("/api/conta/criar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario: "dono", email: "dono@exemplo.com", senha: "1234", convite: "abc" }),
  })
  sessao = String((res.headers["set-cookie"] as string[])[0]).split(";")[0]
  contaId = (JSON.parse(res.body) as { id: string }).id
})

afterAll(async () => {
  await new Promise((ok) => server.close(ok))
  await rm(dir, { recursive: true, force: true })
})

describe("servidor de produção: arquivos", () => {
  it("responde o healthcheck", async () => {
    expect(await call("/healthz")).toMatchObject({ status: 200, body: "ok" })
  })

  it("entrega o index.html sem cache", async () => {
    const res = await call("/")
    expect(res.status).toBe(200)
    expect(res.body).toContain("<title>Guitarra</title>")
    expect(res.headers["cache-control"]).toBe("no-cache")
  })

  it("entrega o index.html nas rotas do app", async () => {
    for (const path of ["/solo", "/progressoes/nova", "/progressoes/lv1?x=1"]) {
      const res = await call(path)
      expect(res.status).toBe(200)
      expect(res.body).toContain("<title>Guitarra</title>")
    }
  })

  it("entrega assets com cache longo e MIME certo", async () => {
    const res = await call("/assets/app-abc.js")
    expect(res.status).toBe(200)
    expect(res.headers["content-type"]).toContain("text/javascript")
    expect(res.headers["cache-control"]).toContain("immutable")
  })

  it("dá 404 para arquivo inexistente com extensão", async () => {
    expect((await call("/assets/velho-123.js")).status).toBe(404)
  })

  it("não sai da pasta dist", async () => {
    for (const path of ["/../segredo.txt", "/%2e%2e/segredo.txt", "/assets/..%2f..%2fsegredo.txt"]) {
      const res = await call(path)
      expect(res.body).not.toContain("não pode vazar")
    }
  })

  it("recusa outros métodos fora da API", async () => {
    expect((await call("/", { method: "POST" })).status).toBe(405)
  })
})

describe("servidor de produção: API de progressões", () => {
  it("pede a sessão", async () => {
    expect((await call("/api/progressoes")).status).toBe(401)
    expect((await call("/api/repertorio")).status).toBe(401)
  })

  it("começa com a lista vazia", async () => {
    const res = await call("/api/progressoes", { headers: { Cookie: sessao } })
    expect(res.status).toBe(200)
    expect(JSON.parse(res.body)).toEqual([])
  })

  it("grava e lê de volta, vindo do próprio domínio", async () => {
    const headers = {
      Host: "guitarra.exemplo.com",
      Origin: "https://guitarra.exemplo.com",
      "Content-Type": "application/json",
      Cookie: sessao,
    }
    const put = await call("/api/progressoes", { method: "PUT", headers, body: JSON.stringify([progression]) })
    expect(put.status).toBe(200)
    const file = join(dir, "dados/usuarios", contaId, "minhas-progressoes.json")
    expect(JSON.parse(await readFile(file, "utf8"))).toEqual([progression])
    expect(JSON.parse((await call("/api/progressoes", { headers: { Cookie: sessao } })).body)).toEqual([progression])
  })

  it("recusa outra origem", async () => {
    const res = await call("/api/progressoes", {
      method: "PUT",
      headers: { Host: "guitarra.exemplo.com", Origin: "https://outro.site", "Content-Type": "application/json", Cookie: sessao },
      body: "[]",
    })
    expect(res.status).toBe(403)
  })

  it("recusa JSON inválido e dados fora do formato", async () => {
    const headers = { "Content-Type": "application/json", Cookie: sessao }
    expect((await call("/api/progressoes", { method: "PUT", headers, body: "{" })).status).toBe(400)
    expect((await call("/api/progressoes", { method: "PUT", headers, body: '[{"id":1}]' })).status).toBe(400)
  })
})

describe("checagem de origem", () => {
  it("local: só localhost na mesma porta", () => {
    expect(localhostOnly("http://localhost:5199", "localhost:5199")).toBe(true)
    expect(localhostOnly("http://127.0.0.1:5199", "127.0.0.1:5199")).toBe(true)
    expect(localhostOnly("http://evil.com:5199", "evil.com:5199")).toBe(false)
  })

  it("produção: mesmo host", () => {
    expect(sameHost("https://guitarra.exemplo.com", "guitarra.exemplo.com")).toBe(true)
    expect(sameHost("https://evil.com", "guitarra.exemplo.com")).toBe(false)
  })
})
