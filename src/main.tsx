import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "react-router"

import "./index.css"
import { contaAtual, useConta } from "./features/conta/api"

const root = createRoot(document.getElementById("root")!)

/** Fundo da madeira enquanto descobre se há alguém na sessão. */
root.render(<div className="wood-grain min-h-svh bg-background" />)

/**
 * Sessão que caiu no meio do uso (senha trocada em outro aparelho, conta
 * desativada): qualquer 401 da API recarrega, e a tela de entrar aparece.
 */
function recarregaSeSessaoCair() {
  const original = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const res = await original(input, init)
    if (res.status === 401) {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
      if (url.includes("/api/") && !url.includes("/api/conta/entrar")) location.reload()
    }
    return res
  }
}

async function boot() {
  const conta = await contaAtual()
  // o link do e-mail de senha nova abre a tela de entrar mesmo com alguém na sessão
  if (!conta || location.pathname === "/redefinir") {
    const { AuthScreen } = await import("./features/conta/AuthScreen")
    root.render(
      <StrictMode>
        <AuthScreen />
      </StrictMode>
    )
    return
  }
  useConta.setState({ conta })
  // as preferências e o progresso vêm da conta antes de as telas (e as stores) existirem
  const { loadAccountState } = await import("./lib/account-storage")
  await loadAccountState()
  recarregaSeSessaoCair()
  const [{ router }, { startPracticeTracker }] = await Promise.all([
    import("./App"),
    import("./features/metronome/practice-tracker"),
  ])
  startPracticeTracker()
  root.render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>
  )
}

boot().catch((error: Error) => {
  root.render(
    <div className="wood-grain flex min-h-svh flex-col items-center justify-center gap-4 bg-background p-6 text-center">
      <p className="font-display text-4xl font-extrabold">Não deu para abrir o Guitarra</p>
      <p className="max-w-md text-muted-foreground">{error.message}</p>
      <button
        type="button"
        onClick={() => location.reload()}
        className="h-11 rounded-full bg-primary px-6 font-semibold text-primary-foreground"
      >
        Tentar de novo
      </button>
    </div>
  )
})
