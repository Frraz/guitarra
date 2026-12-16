/**
 * Tela de entrada: entrar (usuário ou e-mail), criar conta com convite,
 * esqueci a senha e criar senha nova pelo link do e-mail. Aparece no lugar do
 * app inteiro enquanto ninguém entrou; não usa o roteador.
 */
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react"
import { ArrowLeftIcon, LoaderCircleIcon, MailCheckIcon } from "lucide-react"

import { PickMark } from "@/components/layout/PickMark"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

import { SenhaInput } from "./SenhaInput"
import { criarConta, entrar, esqueciSenha, redefinirSenha, SENHA_MIN, statusContas, type StatusContas } from "./api"

type Modo = "entrar" | "criar" | "esqueci" | "redefinir"

const tokenDaUrl = () =>
  location.pathname === "/redefinir" ? new URLSearchParams(location.search).get("token") : null

export function AuthScreen() {
  const [status, setStatus] = useState<StatusContas | null>(null)
  const [statusErro, setStatusErro] = useState<string | null>(null)
  const [token] = useState(tokenDaUrl)
  const [modo, setModo] = useState<Modo>(token ? "redefinir" : "entrar")

  useEffect(() => {
    statusContas()
      .then((s) => {
        setStatus(s)
        if (s.primeiraConta && !tokenDaUrl()) setModo("criar")
      })
      .catch((e: Error) => setStatusErro(e.message))
  }, [])

  return (
    <div className="wood-grain grid min-h-svh bg-background lg:grid-cols-[minmax(0,1.15fr)_minmax(28rem,1fr)]">
      <Marca />
      <main className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:border-l lg:border-border/60 lg:bg-rail/40 lg:px-14">
        <div className="mx-auto w-full max-w-[25rem]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <PickMark className="h-10 w-9" />
            <span className="font-display text-4xl font-extrabold tracking-tight">Guitarra</span>
          </div>
          {statusErro ? (
            <Aviso tom="erro">{statusErro} Recarregue a página para tentar de novo.</Aviso>
          ) : !status ? (
            <LoaderCircleIcon className="mx-auto size-6 animate-spin text-muted-foreground" aria-label="Carregando" />
          ) : modo === "entrar" ? (
            <Entrar status={status} irPara={setModo} />
          ) : modo === "criar" ? (
            <Criar status={status} irPara={setModo} />
          ) : modo === "esqueci" ? (
            <Esqueci status={status} irPara={setModo} />
          ) : (
            <Redefinir token={token ?? ""} irPara={setModo} />
          )}
        </div>
      </main>
    </div>
  )
}

/** Lado esquerdo (telas largas): a marca e um braço de guitarra com a pentatônica acesa. */
function Marca() {
  return (
    <section
      aria-hidden
      className="relative hidden flex-col justify-between overflow-hidden px-14 py-12 lg:flex xl:px-20"
    >
      <div className="flex items-center gap-3">
        <PickMark className="h-11 w-10" />
        <span className="font-display text-4xl font-extrabold tracking-tight">Guitarra</span>
      </div>
      <div className="flex flex-col gap-10">
        <p className="max-w-[16ch] font-display text-6xl leading-[0.95] font-extrabold tracking-tight xl:text-7xl">
          Seu estúdio de prática.
        </p>
        <Braco />
        <p className="max-w-[44ch] text-base text-muted-foreground">
          Suas músicas, tablaturas, gravações e o seu progresso ficam na sua conta. Entre de qualquer aparelho e continue
          de onde parou.
        </p>
      </div>
      <div aria-hidden className="rule-brass h-px" />
    </section>
  )
}

/** Desenho do braço: 6 cordas, casas 5 a 8, pentatônica de Lá menor acesa como válvulas. */
function Braco() {
  const frets = [5, 6, 7, 8]
  const W = 560
  const H = 200
  const pad = 26
  const col = (W - pad * 2) / frets.length
  const gap = (H - pad * 2) / 5
  // corda (0 = 1ª, em cima) → casas da pentatônica; tônica (Lá) maior
  const notas: [number, number, boolean][] = [
    [0, 5, false], [0, 8, false],
    [1, 5, false], [1, 8, false],
    [2, 5, false], [2, 7, true],
    [3, 5, false], [3, 7, false],
    [4, 5, false], [4, 7, false],
    [5, 5, true], [5, 8, false],
  ]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[36rem]">
      <defs>
        <radialGradient id="valvula" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#ffe2a6" />
          <stop offset="45%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="color-mix(in oklab, var(--primary) 55%, black)" />
        </radialGradient>
        <filter id="brilho" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <rect x={pad - 8} y={pad - 14} width={W - pad * 2 + 16} height={H - pad * 2 + 28} rx="10" className="fill-surface-2" />
      {frets.map((f, i) => (
        <g key={f}>
          <line
            x1={pad + col * (i + 1)}
            x2={pad + col * (i + 1)}
            y1={pad - 14}
            y2={H - pad + 14}
            stroke="color-mix(in oklab, var(--brass) 55%, transparent)"
            strokeWidth="3"
          />
          <text
            x={pad + col * i + col / 2}
            y={H - 2}
            textAnchor="middle"
            className="fill-muted-foreground font-sans text-[13px] tabular-nums"
          >
            {f}
          </text>
        </g>
      ))}
      {[0, 1, 2, 3, 4, 5].map((s) => (
        <line
          key={s}
          x1={pad - 8}
          x2={W - pad + 8}
          y1={pad + gap * s}
          y2={pad + gap * s}
          stroke="rgb(235 228 215 / 0.55)"
          strokeWidth={1 + s * 0.35}
        />
      ))}
      {notas.map(([s, f, tonica]) => {
        const cx = pad + col * (f - frets[0]) + col / 2
        const cy = pad + gap * s
        const r = tonica ? 13 : 10
        return (
          <g key={`${s}-${f}`}>
            <circle cx={cx} cy={cy} r={r + 6} fill="var(--primary)" opacity={tonica ? 0.55 : 0.32} filter="url(#brilho)" />
            <circle cx={cx} cy={cy} r={r} fill="url(#valvula)" />
          </g>
        )
      })}
    </svg>
  )
}

// ---------- formulários ----------

type FormProps = { status: StatusContas; irPara: (m: Modo) => void }

function Cabecalho({ titulo, texto }: { titulo: string; texto?: ReactNode }) {
  return (
    <header className="mb-8">
      <h1 className="font-display text-5xl leading-none font-extrabold tracking-tight">{titulo}</h1>
      {texto && <p className="mt-3 text-[0.95rem] text-muted-foreground">{texto}</p>}
    </header>
  )
}

function Aviso({ tom, children }: { tom: "erro" | "ok"; children: ReactNode }) {
  return (
    <p
      role={tom === "erro" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-4 py-3 text-sm leading-relaxed",
        tom === "erro"
          ? "border-destructive/40 bg-destructive/10 text-foreground"
          : "border-in-tune/40 bg-in-tune/10 text-foreground"
      )}
    >
      {children}
    </p>
  )
}

function Campo({
  label,
  dica,
  children,
}: {
  label: string
  dica?: string
  children: (id: string, dicaId?: string) => ReactNode
}) {
  const id = useId()
  const dicaId = dica ? `${id}-dica` : undefined
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children(id, dicaId)}
      {dica && (
        <p id={dicaId} className="text-xs text-muted-foreground">
          {dica}
        </p>
      )}
    </div>
  )
}

function useEnvio() {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const envia = (fn: () => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      await fn()
    } catch (error) {
      setErro((error as Error).message)
      setEnviando(false)
    }
  }
  return { enviando, erro, envia }
}

function Enviar({ enviando, children }: { enviando: boolean; children: ReactNode }) {
  return (
    <Button type="submit" size="lg" disabled={enviando} className="h-12 w-full rounded-xl text-base">
      {enviando && <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />}
      {children}
    </Button>
  )
}

function Voltar({ onClick, children = "Voltar para entrar" }: { onClick: () => void; children?: ReactNode }) {
  return (
    <Button type="button" variant="ghost" onClick={onClick} className="-ml-3 self-start">
      <ArrowLeftIcon data-icon="inline-start" />
      {children}
    </Button>
  )
}

/** Depois de entrar: recarrega na mesma tela (o app abre já com os dados da conta). */
const abrirApp = () => (location.pathname === "/redefinir" ? location.assign("/") : location.reload())

function Entrar({ status, irPara }: FormProps) {
  const [identificador, setIdentificador] = useState("")
  const [senha, setSenha] = useState("")
  const { enviando, erro, envia } = useEnvio()
  return (
    <div className="flex flex-col gap-8">
      <Cabecalho titulo="Entrar" texto="Com o seu usuário ou e-mail." />
      <form
        className="flex flex-col gap-5"
        onSubmit={envia(async () => {
          await entrar(identificador, senha)
          abrirApp()
        })}
      >
        <Campo label="Usuário ou e-mail">
          {(id) => (
            <Input
              id={id}
              value={identificador}
              onChange={(e) => setIdentificador(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              required
              className="h-12 text-base"
            />
          )}
        </Campo>
        <Campo label="Senha">
          {(id) => <SenhaInput id={id} value={senha} onChange={setSenha} autoComplete="current-password" />}
        </Campo>
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <Enviar enviando={enviando}>Entrar</Enviar>
        <Button type="button" variant="link" onClick={() => irPara("esqueci")} className="self-center">
          Esqueci a senha
        </Button>
      </form>
      {status.cadastro && (
        <div className="flex flex-col gap-3 border-t border-border/60 pt-6">
          <p className="text-sm text-muted-foreground">Ganhou um código de convite?</p>
          <Button type="button" variant="outline" size="lg" className="h-12 rounded-xl" onClick={() => irPara("criar")}>
            Criar a minha conta
          </Button>
        </div>
      )}
    </div>
  )
}

function Criar({ status, irPara }: FormProps) {
  const [usuario, setUsuario] = useState("")
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [convite, setConvite] = useState("")
  const { enviando, erro, envia } = useEnvio()
  const primeira = status.primeiraConta

  if (!status.cadastro)
    return (
      <div className="flex flex-col gap-6">
        <Cabecalho titulo="Criar conta" />
        <Aviso tom="erro">
          {primeira
            ? "Ainda não há código de convite. Defina CONVITE no arquivo .env do servidor e reinicie o app."
            : "O cadastro está fechado. Peça para o administrador criar a sua conta."}
        </Aviso>
        {!primeira && <Voltar onClick={() => irPara("entrar")} />}
      </div>
    )

  return (
    <div className="flex flex-col gap-8">
      <Cabecalho
        titulo={primeira ? "Primeira conta" : "Criar conta"}
        texto={
          primeira
            ? "Esta conta será a do administrador: ela cria, desativa e troca a senha das outras. O código é o CONVITE do arquivo .env do servidor."
            : "Cada conta tem as próprias músicas, gravações, preferências e progresso."
        }
      />
      <form
        className="flex flex-col gap-5"
        onSubmit={envia(async () => {
          await criarConta({ usuario, email, senha, convite })
          abrirApp()
        })}
      >
        <Campo label="Usuário" dica="De 3 a 32 caracteres, sem espaço e sem acento.">
          {(id, dica) => (
            <Input
              id={id}
              value={usuario}
              onChange={(e) => setUsuario(e.target.value.toLowerCase().replace(/\s/g, ""))}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-describedby={dica}
              minLength={3}
              maxLength={32}
              autoFocus
              required
              className="h-12 text-base"
            />
          )}
        </Campo>
        <Campo label="E-mail" dica="Serve para entrar e para recuperar a senha.">
          {(id, dica) => (
            <Input
              id={id}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              aria-describedby={dica}
              required
              className="h-12 text-base"
            />
          )}
        </Campo>
        <Campo label="Senha" dica={`Pelo menos ${SENHA_MIN} caracteres.`}>
          {(id, dica) => (
            <SenhaInput id={id} value={senha} onChange={setSenha} autoComplete="new-password" describedBy={dica} />
          )}
        </Campo>
        <Campo label="Código de convite">
          {(id) => (
            <Input
              id={id}
              value={convite}
              onChange={(e) => setConvite(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              className="h-12 text-base"
            />
          )}
        </Campo>
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <Enviar enviando={enviando}>{primeira ? "Criar e entrar" : "Criar conta"}</Enviar>
      </form>
      {!primeira && <Voltar onClick={() => irPara("entrar")}>Já tenho conta</Voltar>}
    </div>
  )
}

function Esqueci({ status, irPara }: FormProps) {
  const [identificador, setIdentificador] = useState("")
  const [enviado, setEnviado] = useState(false)
  const { enviando, erro, envia } = useEnvio()

  if (!status.email)
    return (
      <div className="flex flex-col gap-6">
        <Cabecalho titulo="Esqueci a senha" />
        <Aviso tom="erro">
          O envio de e-mail não está ligado neste app. Peça para o administrador criar uma senha nova para você.
        </Aviso>
        <Voltar onClick={() => irPara("entrar")} />
      </div>
    )

  if (enviado)
    return (
      <div className="flex flex-col gap-6">
        <MailCheckIcon className="size-10 text-primary" aria-hidden />
        <Cabecalho
          titulo="Olhe o seu e-mail"
          texto="Se existir uma conta com esse usuário ou e-mail, o link para criar a senha nova chega em instantes. Ele vale por 1 hora. Confira também a caixa de spam."
        />
        <Voltar onClick={() => irPara("entrar")} />
      </div>
    )

  return (
    <div className="flex flex-col gap-8">
      <Cabecalho titulo="Esqueci a senha" texto="Mandamos um link para o e-mail da conta. Com ele, você cria uma senha nova." />
      <form
        className="flex flex-col gap-5"
        onSubmit={envia(async () => {
          await esqueciSenha(identificador)
          setEnviado(true)
        })}
      >
        <Campo label="Usuário ou e-mail">
          {(id) => (
            <Input
              id={id}
              value={identificador}
              onChange={(e) => setIdentificador(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              required
              className="h-12 text-base"
            />
          )}
        </Campo>
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <Enviar enviando={enviando}>Mandar o link</Enviar>
      </form>
      <Voltar onClick={() => irPara("entrar")} />
    </div>
  )
}

function Redefinir({ token, irPara }: { token: string; irPara: (m: Modo) => void }) {
  const [senha, setSenha] = useState("")
  const { enviando, erro, envia } = useEnvio()
  return (
    <div className="flex flex-col gap-8">
      <Cabecalho titulo="Senha nova" texto="Escolha a senha nova. Depois de salvar, você já entra na conta." />
      <form
        className="flex flex-col gap-5"
        onSubmit={envia(async () => {
          await redefinirSenha(token, senha)
          abrirApp()
        })}
      >
        <Campo label="Senha nova" dica={`Pelo menos ${SENHA_MIN} caracteres.`}>
          {(id, dica) => (
            <SenhaInput
              id={id}
              value={senha}
              onChange={setSenha}
              autoComplete="new-password"
              describedBy={dica}
              autoFocus
            />
          )}
        </Campo>
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <Enviar enviando={enviando}>Salvar e entrar</Enviar>
      </form>
      <Voltar
        onClick={() => {
          history.replaceState(null, "", "/")
          irPara("entrar")
        }}
      />
    </div>
  )
}
