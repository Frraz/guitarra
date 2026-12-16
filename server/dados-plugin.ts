/**
 * Plugin do Vite: liga a mesma API do servidor de produção (contas, progressões
 * e repertório) ao `vite` e ao `vite preview`, para desenvolver.
 *
 *   GUITARRA_DADOS  pasta dos dados (padrão: dados/ do projeto)
 *   CONVITE         código de convite (padrão em desenvolvimento: "guitarra")
 *   SEPARADOR_URL   separador de faixas (padrão http://127.0.0.1:5198, `pnpm separador`)
 */
import { resolve } from "node:path"
import type { Plugin } from "vite"

import { createApiHandler } from "./app.ts"
import { smtpFromEnv } from "./email.ts"

export function dadosPlugin(projectRoot: string): Plugin {
  const api = createApiHandler({
    dadosDir: process.env.GUITARRA_DADOS ? resolve(process.env.GUITARRA_DADOS) : resolve(projectRoot, "dados"),
    separadorUrl: process.env.SEPARADOR_URL ?? "http://127.0.0.1:5198",
    convite: process.env.CONVITE ?? "guitarra",
    smtp: smtpFromEnv(process.env),
    appUrl: process.env.APP_URL || undefined,
  })
  const middleware = (req: Parameters<typeof api>[0], res: Parameters<typeof api>[1], next: () => void) => {
    api(req, res, next).catch(next)
  }

  return {
    name: "guitarra-dados",
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}
