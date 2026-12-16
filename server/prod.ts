/**
 * Ponto de entrada do servidor de produção: `node server/prod.ts`.
 *
 *   PORT           porta (padrão 3000)
 *   DADOS_DIR      pasta dos dados (padrão /data, o volume do Docker):
 *                  contas.json, segredo e usuarios/<id>/ (progressões, repertório, preferências)
 *   SEPARADOR_URL  serviço de separação de faixas (padrão http://separador:8000)
 *   CONVITE        código de convite para criar conta (o painel do administrador pode trocar)
 *   APP_URL        endereço público (ex.: https://guitarra.exemplo.com), para o link do e-mail
 *   SMTP_USUARIO, SMTP_SENHA   liga o "Esqueci a senha" por e-mail (Gmail com senha de app);
 *   SMTP_HOST, SMTP_PORTA, SMTP_DE  opcionais (padrão smtp.gmail.com:465)
 */
import { createServer } from "node:http"
import { resolve } from "node:path"

import { createApp } from "./app.ts"
import { smtpFromEnv } from "./email.ts"

const port = Number(process.env.PORT ?? 3000)
const dadosDir = process.env.DADOS_DIR ?? "/data"

const server = createServer(
  createApp({
    distDir: resolve(import.meta.dirname, "../dist"),
    dadosDir,
    separadorUrl: process.env.SEPARADOR_URL ?? "http://separador:8000",
    convite: process.env.CONVITE || undefined,
    smtp: smtpFromEnv(process.env),
    appUrl: process.env.APP_URL || undefined,
  }),
)

server.listen(port, () => {
  console.log(`Guitarra no ar na porta ${port} (dados em ${dadosDir})`)
})

// `docker stop` manda SIGTERM: fecha o servidor em vez de esperar o kill
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 3000).unref()
  })
}
