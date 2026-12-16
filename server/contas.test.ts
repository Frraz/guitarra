import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises"
import { createServer as createTcpServer, type Server as TcpServer } from "node:net"
import { createServer, request, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { createApp } from "./app.ts"
import { confereSenha, hashSenha } from "./contas.ts"
import { sendMail } from "./email.ts"

let dir: string
let server: Server
let port: number
let smtp: TcpServer
let smtpPort: number
/** e-mails recebidos pelo servidor SMTP falso (texto já decodificado) */
const recebidos: { to: string; text: string }[] = []

type Res = { status: number; headers: Record<string, unknown>; body: string; json: Record<string, unknown> }

function call(
  path: string,
  { method = "GET", cookie, body, headers = {} }: { method?: string; cookie?: string; body?: unknown; headers?: Record<string, string> } = {},
) {
  return new Promise<Res>((ok, fail) => {
    const h: Record<string, string> = { ...headers }
    if (cookie) h.Cookie = cookie
    if (body !== undefined) h["Content-Type"] = "application/json"
    const req = request({ host: "127.0.0.1", port, path, method, headers: h }, (res) => {
      let data = ""
      res.setEncoding("utf8")
      res.on("data", (c: string) => (data += c))
      res.on("end", () => {
        let json: Record<string, unknown> = {}
        try {
          json = JSON.parse(data) as Record<string, unknown>
        } catch {
          // não é JSON
        }
        ok({ status: res.statusCode ?? 0, headers: res.headers, body: data, json })
      })
    })
    req.on("error", fail)
    req.end(body === undefined ? undefined : JSON.stringify(body))
  })
}

const cookieDe = (res: Res) => String((res.headers["set-cookie"] as string[] | undefined)?.[0] ?? "").split(";")[0]

/** SMTP falso, sem TLS: aceita tudo e guarda a mensagem. */
function fakeSmtp() {
  return createTcpServer((socket) => {
    socket.setEncoding("utf8")
    let data = false
    let msg = ""
    let to = ""
    socket.write("220 falso\r\n")
    socket.on("data", (chunk: string) => {
      if (data) {
        msg += chunk
        if (msg.endsWith("\r\n.\r\n")) {
          data = false
          const b64 = msg.split("\r\n\r\n")[1].replace(/\r\n\.\r\n$/, "").replace(/\r\n/g, "")
          recebidos.push({ to, text: Buffer.from(b64, "base64").toString("utf8") })
          socket.write("250 ok\r\n")
        }
        return
      }
      for (const line of chunk.split("\r\n").filter(Boolean)) {
        if (line.startsWith("EHLO")) socket.write("250-falso\r\n250 AUTH LOGIN\r\n")
        else if (line === "AUTH LOGIN") socket.write("334 VXNlcm5hbWU6\r\n")
        else if (line.startsWith("MAIL FROM")) socket.write("250 ok\r\n")
        else if (line.startsWith("RCPT TO")) {
          to = line.slice(9, -1)
          socket.write("250 ok\r\n")
        } else if (line === "DATA") {
          data = true
          msg = ""
          socket.write("354 manda\r\n")
        } else if (line === "QUIT") socket.end("221 tchau\r\n")
        else if (Buffer.from(line, "base64").toString() === "senha-app") socket.write("235 ok\r\n")
        else socket.write("334 UGFzc3dvcmQ6\r\n")
      }
    })
  })
}

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "guitarra-contas-"))
  await mkdir(join(dir, "dist"), { recursive: true })
  await writeFile(join(dir, "dist/index.html"), "<!doctype html>")
  // dados de antes das contas: a primeira conta herda
  await mkdir(join(dir, "dados/repertorio"), { recursive: true })
  await writeFile(join(dir, "dados/minhas-progressoes.json"), "[]")
  smtp = fakeSmtp()
  await new Promise<void>((ok) => smtp.listen(0, "127.0.0.1", ok))
  smtpPort = (smtp.address() as AddressInfo).port
  server = createServer(
    createApp({
      distDir: join(dir, "dist"),
      dadosDir: join(dir, "dados"),
      convite: "violao",
      appUrl: "https://guitarra.exemplo.com",
      smtp: { host: "127.0.0.1", port: smtpPort, user: "app@exemplo.com", pass: "senha-app", secure: false },
    }),
  )
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok))
  port = (server.address() as AddressInfo).port
})

afterAll(async () => {
  await new Promise((ok) => server.close(ok))
  await new Promise((ok) => smtp.close(ok))
  await rm(dir, { recursive: true, force: true })
})

let admin = ""
let adminId = ""
let bia = ""
let biaId = ""

describe("senha", () => {
  it("guarda só o hash e confere", async () => {
    const h = await hashSenha("12345")
    expect(h).not.toContain("12345")
    expect(await confereSenha("12345", h)).toBe(true)
    expect(await confereSenha("1234", h)).toBe(false)
  })
})

describe("cadastro", () => {
  it("mostra que é a primeira conta", async () => {
    expect((await call("/api/conta/status")).json).toEqual({ primeiraConta: true, cadastro: true, email: true })
  })

  it("pede o convite certo", async () => {
    const res = await call("/api/conta/criar", {
      method: "POST",
      body: { usuario: "ferraz", email: "f@exemplo.com", senha: "12345", convite: "errado" },
    })
    expect(res.status).toBe(403)
  })

  it("a primeira conta vira administradora, entra e herda os dados antigos", async () => {
    const res = await call("/api/conta/criar", {
      method: "POST",
      body: { usuario: "Ferraz", email: "F@Exemplo.com", senha: "12345", convite: "violao" },
    })
    expect(res.status).toBe(201)
    expect(res.json).toMatchObject({ usuario: "ferraz", email: "f@exemplo.com", admin: true })
    admin = cookieDe(res)
    adminId = String(res.json.id)
    expect(res.headers["set-cookie"]).toEqual([expect.stringContaining("HttpOnly")])
    await stat(join(dir, "dados/usuarios", adminId, "repertorio"))
    await stat(join(dir, "dados/usuarios", adminId, "minhas-progressoes.json"))
    const arquivo = await readFile(join(dir, "dados/contas.json"), "utf8")
    expect(arquivo).not.toContain("12345")
  })

  it("a segunda conta é comum; usuário e e-mail não repetem", async () => {
    const dup = await call("/api/conta/criar", {
      method: "POST",
      body: { usuario: "ferraz", email: "outro@exemplo.com", senha: "1234", convite: "violao" },
    })
    expect(dup.status).toBe(409)
    const res = await call("/api/conta/criar", {
      method: "POST",
      body: { usuario: "bia", email: "bia@exemplo.com", senha: "1234", convite: "violao" },
    })
    expect(res.status).toBe(201)
    expect(res.json.admin).toBe(false)
    bia = cookieDe(res)
    biaId = String(res.json.id)
  })

  it("recusa usuário com espaço e senha curta", async () => {
    const r1 = await call("/api/conta/criar", {
      method: "POST",
      body: { usuario: "ana maria", email: "ana@exemplo.com", senha: "1234", convite: "violao" },
    })
    expect(r1.status).toBe(400)
    const r2 = await call("/api/conta/criar", {
      method: "POST",
      body: { usuario: "ana", email: "ana@exemplo.com", senha: "123", convite: "violao" },
    })
    expect(r2.status).toBe(400)
  })
})

describe("entrar", () => {
  it("entra com o usuário ou com o e-mail", async () => {
    const porUsuario = await call("/api/conta/entrar", { method: "POST", body: { identificador: "BIA", senha: "1234" } })
    expect(porUsuario.status).toBe(200)
    const porEmail = await call("/api/conta/entrar", {
      method: "POST",
      body: { identificador: "bia@exemplo.com", senha: "1234" },
    })
    expect(porEmail.status).toBe(200)
    expect((await call("/api/conta/eu", { cookie: cookieDe(porEmail) })).json).toMatchObject({ usuario: "bia" })
  })

  it("senha errada não entra e não diz se a conta existe", async () => {
    const a = await call("/api/conta/entrar", { method: "POST", body: { identificador: "bia", senha: "0000" } })
    const b = await call("/api/conta/entrar", { method: "POST", body: { identificador: "ninguem", senha: "0000" } })
    expect(a.status).toBe(401)
    expect(b.status).toBe(401)
    expect(a.json.erro).toBe(b.json.erro)
  })

  it("trava depois de muitas tentativas erradas", async () => {
    let ultimo = 0
    for (let i = 0; i < 11; i++)
      ultimo = (
        await call("/api/conta/entrar", {
          method: "POST",
          body: { identificador: "alvo", senha: "x" },
          headers: { "X-Real-IP": "10.0.0.9" },
        })
      ).status
    expect(ultimo).toBe(429)
  })

  it("cookie adulterado não vale", async () => {
    const falso = admin.replace(/.$/, (c) => (c === "A" ? "B" : "A"))
    expect((await call("/api/conta/eu", { cookie: falso })).status).toBe(401)
  })

  it("sessão HTTPS sai com Secure", async () => {
    const res = await call("/api/conta/entrar", {
      method: "POST",
      body: { identificador: "bia", senha: "1234" },
      headers: { "X-Forwarded-Proto": "https" },
    })
    expect(String(res.headers["set-cookie"])).toContain("Secure")
  })
})

describe("dados separados por conta", () => {
  it("cada um vê só as próprias músicas e preferências", async () => {
    const agora = new Date().toISOString()
    const song = {
      id: "so-da-bia",
      title: "Só da Bia",
      tuning: [40, 45, 50, 55, 59, 64],
      capo: 0,
      bpm: 90,
      ts: [4, 4],
      measures: [{ beats: [{ d: 1, n: [] }] }],
      createdAt: agora,
      updatedAt: agora,
    }
    expect((await call("/api/repertorio/so-da-bia", { method: "PUT", cookie: bia, body: song })).status).toBe(200)
    expect((await call("/api/repertorio", { cookie: bia })).body).toContain("so-da-bia")
    expect((await call("/api/repertorio", { cookie: admin })).body).not.toContain("so-da-bia")
    expect((await call("/api/repertorio/so-da-bia", { cookie: admin })).status).toBe(404)

    const estado = { "guitarra:settings": JSON.stringify({ state: { bpm: 133 }, version: 5 }) }
    expect((await call("/api/conta/estado", { method: "PUT", cookie: bia, body: estado })).status).toBe(200)
    expect((await call("/api/conta/estado", { cookie: bia })).json).toEqual(estado)
    expect((await call("/api/conta/estado", { cookie: admin })).json).toEqual({})
  })

  it("o estado só aceita as chaves do app", async () => {
    const res = await call("/api/conta/estado", { method: "PUT", cookie: bia, body: { "outra-coisa": "x" } })
    expect(res.status).toBe(400)
  })
})

describe("minha conta", () => {
  it("muda o usuário sem senha; e-mail e senha pedem a atual", async () => {
    expect((await call("/api/conta/eu", { method: "PATCH", cookie: bia, body: { usuario: "beatriz" } })).json).toMatchObject({
      usuario: "beatriz",
    })
    const semSenha = await call("/api/conta/eu", { method: "PATCH", cookie: bia, body: { email: "b@exemplo.com" } })
    expect(semSenha.status).toBe(403)
    const comSenha = await call("/api/conta/eu", {
      method: "PATCH",
      cookie: bia,
      body: { email: "b@exemplo.com", senhaAtual: "1234" },
    })
    expect(comSenha.json).toMatchObject({ email: "b@exemplo.com" })
  })

  it("trocar a senha derruba as outras sessões e mantém esta", async () => {
    const outra = cookieDe(
      await call("/api/conta/entrar", { method: "POST", body: { identificador: "beatriz", senha: "1234" } }),
    )
    const res = await call("/api/conta/eu", {
      method: "PATCH",
      cookie: bia,
      body: { senhaAtual: "1234", senhaNova: "abcd" },
    })
    expect(res.status).toBe(200)
    bia = cookieDe(res)
    expect((await call("/api/conta/eu", { cookie: outra })).status).toBe(401)
    expect((await call("/api/conta/eu", { cookie: bia })).status).toBe(200)
  })
})

describe("esqueci a senha", () => {
  it("manda o link por e-mail e o link troca a senha uma vez só", async () => {
    recebidos.length = 0
    const res = await call("/api/conta/esqueci", { method: "POST", body: { identificador: "b@exemplo.com" } })
    expect(res.status).toBe(200)
    expect(recebidos).toHaveLength(1)
    expect(recebidos[0].to).toBe("b@exemplo.com")
    const link = recebidos[0].text.match(/https:\/\/guitarra\.exemplo\.com\/redefinir\?token=(\S+)/)
    expect(link).not.toBeNull()
    const token = decodeURIComponent(link![1])

    const ok = await call("/api/conta/redefinir", { method: "POST", body: { token, senha: "nova1" } })
    expect(ok.status).toBe(200)
    const denovo = await call("/api/conta/redefinir", { method: "POST", body: { token, senha: "nova2" } })
    expect(denovo.status).toBe(400)
    expect(
      (await call("/api/conta/entrar", { method: "POST", body: { identificador: "beatriz", senha: "nova1" } })).status,
    ).toBe(200)
  })

  it("conta que não existe recebe a mesma resposta e nenhum e-mail", async () => {
    recebidos.length = 0
    const res = await call("/api/conta/esqueci", { method: "POST", body: { identificador: "fantasma" } })
    expect(res.status).toBe(200)
    expect(recebidos).toHaveLength(0)
  })
})

describe("administrador", () => {
  it("só o administrador entra no painel", async () => {
    const comum = cookieDe(
      await call("/api/conta/entrar", { method: "POST", body: { identificador: "beatriz", senha: "nova1" } }),
    )
    expect((await call("/api/admin/usuarios", { cookie: comum })).status).toBe(403)
    expect((await call("/api/admin/usuarios")).status).toBe(401)
    const lista = await call("/api/admin/usuarios", { cookie: admin })
    expect(lista.status).toBe(200)
    expect(lista.body).not.toContain("scrypt")
  })

  it("cria conta, troca a senha, desativa e apaga", async () => {
    const nova = await call("/api/admin/usuarios", {
      method: "POST",
      cookie: admin,
      body: { usuario: "caio", email: "caio@exemplo.com", senha: "1111", admin: false },
    })
    expect(nova.status).toBe(201)
    const caioId = String(nova.json.id)
    const caio = cookieDe(
      await call("/api/conta/entrar", { method: "POST", body: { identificador: "caio", senha: "1111" } }),
    )
    expect((await call("/api/conta/eu", { cookie: caio })).status).toBe(200)

    await call(`/api/admin/usuarios/${caioId}`, { method: "PATCH", cookie: admin, body: { senha: "2222" } })
    expect((await call("/api/conta/eu", { cookie: caio })).status).toBe(401)

    await call(`/api/admin/usuarios/${caioId}`, { method: "PATCH", cookie: admin, body: { ativo: false } })
    const bloqueado = await call("/api/conta/entrar", { method: "POST", body: { identificador: "caio", senha: "2222" } })
    expect(bloqueado.status).toBe(403)

    expect((await call(`/api/admin/usuarios/${caioId}`, { method: "DELETE", cookie: admin })).status).toBe(200)
    await expect(stat(join(dir, "dados/usuarios", caioId))).rejects.toThrow()
  })

  it("não deixa o administrador se trancar para fora", async () => {
    expect(
      (await call(`/api/admin/usuarios/${adminId}`, { method: "PATCH", cookie: admin, body: { ativo: false } })).status,
    ).toBe(400)
    expect((await call(`/api/admin/usuarios/${adminId}`, { method: "DELETE", cookie: admin })).status).toBe(400)
  })

  it("troca e fecha o convite", async () => {
    expect((await call("/api/admin/convite", { cookie: admin })).json).toEqual({ convite: "violao", origem: "env" })
    await call("/api/admin/convite", { method: "PUT", cookie: admin, body: { convite: "" } })
    expect((await call("/api/conta/status")).json).toMatchObject({ cadastro: false, primeiraConta: false })
    const fechado = await call("/api/conta/criar", {
      method: "POST",
      body: { usuario: "dani", email: "dani@exemplo.com", senha: "1234", convite: "violao" },
    })
    expect(fechado.status).toBe(403)
  })

  it("recusa pedidos de outra origem", async () => {
    const res = await call("/api/admin/usuarios", {
      method: "POST",
      cookie: admin,
      body: { usuario: "x", email: "x@x.com", senha: "1234" },
      headers: { Host: "guitarra.exemplo.com", Origin: "https://malvado.com" },
    })
    expect(res.status).toBe(403)
  })

  it("a bia continua com as coisas dela", async () => {
    expect((await call("/api/repertorio", { cookie: bia })).status).toBe(401) // senha trocada pelo link
    const nova = cookieDe(
      await call("/api/conta/entrar", { method: "POST", body: { identificador: "beatriz", senha: "nova1" } }),
    )
    expect((await call("/api/repertorio", { cookie: nova })).body).toContain("so-da-bia")
    expect(biaId).toMatch(/^[a-f0-9]{12}$/)
  })
})

describe("e-mail", () => {
  it("senha de app errada vira mensagem clara", async () => {
    await expect(
      sendMail(
        { host: "127.0.0.1", port: smtpPort, user: "app@exemplo.com", pass: "errada", secure: false },
        { to: "x@exemplo.com", subject: "Teste", text: "oi" },
      ),
    ).rejects.toThrow()
  })
})
