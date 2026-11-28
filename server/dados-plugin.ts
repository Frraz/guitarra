/**
 * Plugin do Vite que guarda "Minhas progressões" num arquivo do projeto
 * (dados/minhas-progressoes.json), tanto no `vite` (dev) quanto no `vite preview`.
 * A API em si fica em server/dados-api.ts.
 */
import { resolve } from "node:path"
import type { Plugin } from "vite"

import { createDadosHandler, localhostOnly } from "./dados-api.ts"

export function dadosPlugin(projectRoot: string): Plugin {
  const handler = createDadosHandler({
    file: resolve(projectRoot, "dados/minhas-progressoes.json"),
    isAllowedOrigin: localhostOnly,
  })

  return {
    name: "guitarra-dados",
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}
