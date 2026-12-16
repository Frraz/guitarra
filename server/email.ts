/**
 * Envio de e-mail por SMTP, sem dependências (node:tls / node:net). Feito para
 * o Gmail com "senha de app" (smtp.gmail.com:465, TLS direto, AUTH LOGIN), mas
 * serve para qualquer servidor SMTP com TLS na porta 465.
 *
 * Usado só para o "Esqueci a senha". Sem SMTP configurado, o app avisa para
 * pedir a senha nova ao administrador.
 */
import { connect as connectTcp, type Socket } from "node:net"
import { connect as connectTls } from "node:tls"

export type SmtpConfig = {
  host: string
  port: number
  user: string
  pass: string
  /** remetente; padrão: o próprio usuário */
  from?: string
  /** false só nos testes (servidor falso sem TLS) */
  secure?: boolean
}

export type Mail = { to: string; subject: string; text: string }

/** Lê a configuração das variáveis de ambiente (SMTP_USUARIO e SMTP_SENHA ligam o envio). */
export function smtpFromEnv(env: NodeJS.ProcessEnv): SmtpConfig | undefined {
  if (!env.SMTP_USUARIO || !env.SMTP_SENHA) return undefined
  return {
    host: env.SMTP_HOST || "smtp.gmail.com",
    port: Number(env.SMTP_PORTA || 465),
    user: env.SMTP_USUARIO,
    // a senha de app do Gmail aparece com espaços ("abcd efgh ..."); eles não fazem parte dela
    pass: env.SMTP_SENHA.replace(/\s+/g, ""),
    from: env.SMTP_DE || undefined,
  }
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64")

/** Assunto com acentos: codificado como "encoded-word" UTF-8. */
const encodeHeader = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`)

function buildMessage(from: string, mail: Mail) {
  const body = b64(mail.text.replace(/\r?\n/g, "\r\n"))
    .match(/.{1,76}/g)!
    .join("\r\n")
  return [
    `From: Guitarra <${from}>`,
    `To: <${mail.to}>`,
    `Subject: ${encodeHeader(mail.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}@guitarra>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    body,
  ].join("\r\n")
}

export async function sendMail(config: SmtpConfig, mail: Mail): Promise<void> {
  if (/[\r\n<>]/.test(mail.to)) throw new Error("Endereço de e-mail inválido.")
  const from = config.from ?? config.user
  const socket: Socket =
    config.secure === false
      ? connectTcp({ host: config.host, port: config.port })
      : connectTls({ host: config.host, port: config.port, servername: config.host })
  socket.setTimeout(20_000)

  let buffer = ""
  const waiting: ((line: { code: number; text: string }) => void)[] = []
  const replies: { code: number; text: string }[] = []
  let failure: Error | null = null
  let collected: string[] = []

  socket.setEncoding("utf8")
  socket.on("data", (chunk: string) => {
    buffer += chunk
    let i: number
    while ((i = buffer.indexOf("\r\n")) >= 0) {
      const line = buffer.slice(0, i)
      buffer = buffer.slice(i + 2)
      collected.push(line.slice(4))
      // "250-..." continua; "250 ..." encerra a resposta
      if (line[3] === "-") continue
      const reply = { code: Number(line.slice(0, 3)), text: collected.join(" ") }
      collected = []
      const resolve = waiting.shift()
      if (resolve) resolve(reply)
      else replies.push(reply)
    }
  })
  const fail = (error: Error) => {
    failure = error
    for (const resolve of waiting.splice(0)) resolve({ code: 0, text: error.message })
  }
  socket.on("error", fail)
  socket.on("timeout", () => {
    fail(new Error("O servidor de e-mail não respondeu."))
    socket.destroy()
  })

  const reply = () =>
    new Promise<{ code: number; text: string }>((resolve) => {
      if (failure) return resolve({ code: 0, text: failure.message })
      const ready = replies.shift()
      if (ready) resolve(ready)
      else waiting.push(resolve)
    })
  const expect = async (accepted: number[], step: string) => {
    const r = await reply()
    if (!accepted.includes(r.code)) {
      if (r.code === 535) throw new Error("O servidor de e-mail recusou o usuário ou a senha de app.")
      throw new Error(`Falha no envio do e-mail (${step}: ${r.code || "sem resposta"} ${r.text}).`)
    }
  }
  const send = (line: string) => socket.write(`${line}\r\n`)

  try {
    await expect([220], "conexão")
    send("EHLO guitarra")
    await expect([250], "EHLO")
    send("AUTH LOGIN")
    await expect([334], "AUTH")
    send(b64(config.user))
    await expect([334], "usuário")
    send(b64(config.pass))
    await expect([235], "senha")
    send(`MAIL FROM:<${from}>`)
    await expect([250], "remetente")
    send(`RCPT TO:<${mail.to}>`)
    await expect([250, 251], "destinatário")
    send("DATA")
    await expect([354], "DATA")
    socket.write(`${buildMessage(from, mail)}\r\n.\r\n`)
    await expect([250], "mensagem")
    send("QUIT")
  } finally {
    socket.end()
  }
}
