/**
 * Plugin do Vite que guarda "Minhas progressões" num arquivo do projeto
 * (dados/minhas-progressoes.json) e o Repertório (dados/repertorio/), tanto no `vite` (dev) quanto no `vite preview`.
 * A API em si fica em server/dados-api.ts.
 */
import { resolve } from "node:path"
import type { Plugin } from "vite"

import { createDadosHandler, localhostOnly } from "./dados-api.ts"
import { createRepertorioHandler } from "./repertorio-api.ts"

export function dadosPlugin(projectRoot: string): Plugin {
  // GUITARRA_DADOS troca a pasta (útil para testar sem mexer nos dados de verdade)
  const dados = process.env.GUITARRA_DADOS ? resolve(process.env.GUITARRA_DADOS) : resolve(projectRoot, "dados")
  const handler = createDadosHandler({
    file: resolve(dados, "minhas-progressoes.json"),
    isAllowedOrigin: localhostOnly,
  })
  const repertorio = createRepertorioHandler({
    dir: resolve(dados, "repertorio"),
    isAllowedOrigin: localhostOnly,
    // separador de faixas local: `pnpm separador` (container Docker)
    separadorUrl: process.env.SEPARADOR_URL ?? "http://127.0.0.1:5198",
  })

  return {
    name: "guitarra-dados",
    configureServer(server) {
      server.middlewares.use(handler)
      server.middlewares.use(repertorio)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
      server.middlewares.use(repertorio)
    },
  }
}
