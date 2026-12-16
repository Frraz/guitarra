/**
 * Ponto de entrada do servidor de produção: `node server/prod.ts`.
 *
 *   PORT       porta (padrão 3000)
 *   DADOS_DIR      pasta dos dados (padrão /data, o volume do Docker):
 *                  minhas-progressoes.json e repertorio/
 *   SEPARADOR_URL  serviço de separação de faixas (padrão http://separador:8000)
 */
import { createServer } from "node:http"
import { join, resolve } from "node:path"

import { createApp } from "./app.ts"

const port = Number(process.env.PORT ?? 3000)
const dadosDir = process.env.DADOS_DIR ?? "/data"

const server = createServer(
  createApp({
    distDir: resolve(import.meta.dirname, "../dist"),
    dadosFile: join(dadosDir, "minhas-progressoes.json"),
    repertorioDir: join(dadosDir, "repertorio"),
    separadorUrl: process.env.SEPARADOR_URL ?? "http://separador:8000",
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
