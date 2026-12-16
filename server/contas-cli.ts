/**
 * Recuperar o acesso pelo terminal do servidor (quando ninguém lembra a senha
 * do administrador e o e-mail não está configurado).
 *
 *   docker compose exec guitarra node server/contas-cli.ts listar
 *   docker compose exec guitarra node server/contas-cli.ts senha <usuário ou e-mail> <senha nova>
 *   docker compose exec guitarra node server/contas-cli.ts admin <usuário ou e-mail>
 *   docker compose exec guitarra node server/contas-cli.ts criar <usuário> <e-mail> <senha>   (já como administrador)
 *
 * Depois de mudar algo: docker compose restart guitarra (o app lê as contas ao iniciar).
 */
import { randomBytes } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { hashSenha, SENHA_MIN, USUARIO_RE, type Usuario } from "./contas.ts"

const dir = process.env.DADOS_DIR ?? "/data"
const arquivo = join(dir, "contas.json")

type Arquivo = { usuarios: Usuario[]; convite?: string }

async function carrega(): Promise<Arquivo> {
  try {
    return JSON.parse(await readFile(arquivo, "utf8")) as Arquivo
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { usuarios: [] }
    throw error
  }
}

async function grava(dados: Arquivo) {
  const tmp = `${arquivo}.cli.tmp`
  await writeFile(tmp, `${JSON.stringify(dados, null, 2)}\n`, { encoding: "utf8", mode: 0o600 })
  await rename(tmp, arquivo)
}

function acha(dados: Arquivo, quem: string) {
  const id = quem.trim().toLowerCase()
  const u = dados.usuarios.find((x) => x.usuario === id || x.email === id)
  if (!u) sai(`Conta "${quem}" não encontrada. Veja as contas com: listar`)
  return u
}

function sai(msg: string): never {
  console.error(msg)
  process.exit(1)
}

function senhaOk(senha: string | undefined): string {
  if (!senha || senha.length < SENHA_MIN) sai(`A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`)
  return senha
}

const lembrete = "Pronto. Agora rode: docker compose restart guitarra"
const [comando, a, b, c] = process.argv.slice(2)
const dados = await carrega()

switch (comando) {
  case "listar": {
    if (!dados.usuarios.length) console.log("Nenhuma conta ainda. Crie a primeira no site, com o código do CONVITE.")
    for (const u of dados.usuarios)
      console.log(
        `${u.usuario.padEnd(20)} ${u.email.padEnd(32)} ${u.admin ? "administrador" : "comum".padEnd(13)} ${u.ativo ? "ativa" : "DESATIVADA"}`,
      )
    break
  }
  case "senha": {
    const u = acha(dados, a ?? "")
    u.senha = await hashSenha(senhaOk(b))
    u.versao++
    u.ativo = true
    await grava(dados)
    console.log(`Senha de ${u.usuario} trocada (e a conta está ativa). ${lembrete}`)
    break
  }
  case "admin": {
    const u = acha(dados, a ?? "")
    u.admin = true
    u.ativo = true
    await grava(dados)
    console.log(`${u.usuario} agora é administrador. ${lembrete}`)
    break
  }
  case "criar": {
    const usuario = (a ?? "").trim().toLowerCase()
    const email = (b ?? "").trim().toLowerCase()
    if (!USUARIO_RE.test(usuario)) sai("Usuário inválido: de 3 a 32 caracteres, sem espaço e sem acento.")
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) sai("E-mail inválido.")
    if (dados.usuarios.some((x) => x.usuario === usuario || x.email === email)) sai("Usuário ou e-mail já em uso.")
    const id = randomBytes(6).toString("hex")
    dados.usuarios.push({
      id,
      usuario,
      email,
      senha: await hashSenha(senhaOk(c)),
      admin: true,
      ativo: true,
      versao: 1,
      criadoEm: new Date().toISOString(),
    })
    await mkdir(join(dir, "usuarios", id), { recursive: true })
    await grava(dados)
    console.log(`Administrador ${usuario} criado. ${lembrete}`)
    break
  }
  default:
    console.log(`Uso:
  node server/contas-cli.ts listar
  node server/contas-cli.ts senha <usuário ou e-mail> <senha nova>
  node server/contas-cli.ts admin <usuário ou e-mail>
  node server/contas-cli.ts criar <usuário> <e-mail> <senha>`)
    process.exit(comando ? 1 : 0)
}
