/**
 * Minha conta: ver e mudar o usuário e o e-mail, trocar a senha e sair.
 */
import { useId, useState, type FormEvent, type ReactNode } from "react"
import { Link } from "react-router"
import { LoaderCircleIcon, LogOutIcon, ShieldIcon } from "lucide-react"
import { toast } from "sonner"

import { Page, PageHeader, Panel } from "@/components/layout/Page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { atualizarConta, sair, SENHA_MIN, useConta } from "./api"
import { SenhaInput } from "./SenhaInput"

export function AccountPage() {
  const conta = useConta((s) => s.conta)
  if (!conta) return null
  return (
    <Page width="reading">
      <PageHeader
        title="Minha conta"
        description="As suas músicas, gravações, preferências e o seu progresso ficam guardados nesta conta."
        actions={
          <>
            {conta.admin && (
              <Button variant="outline" asChild>
                <Link to="/admin">
                  <ShieldIcon data-icon="inline-start" />
                  Administração
                </Link>
              </Button>
            )}
            <Button variant="outline" onClick={() => void sair()}>
              <LogOutIcon data-icon="inline-start" />
              Sair
            </Button>
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <DadosForm key={`${conta.usuario}|${conta.email}`} usuario={conta.usuario} email={conta.email} />
        <SenhaForm />
      </div>
    </Page>
  )
}

function Linha({ label, dica, children }: { label: string; dica?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
      {dica && <p className="text-xs text-muted-foreground">{dica}</p>}
    </div>
  )
}

function useSalvar() {
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const salvar = (fn: () => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    setSalvando(true)
    try {
      await fn()
    } catch (error) {
      setErro((error as Error).message)
    } finally {
      setSalvando(false)
    }
  }
  return { salvando, erro, salvar }
}

function Salvar({ salvando, disabled, children }: { salvando: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <Button type="submit" disabled={salvando || disabled} className="self-start">
      {salvando && <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />}
      {children}
    </Button>
  )
}

function Erro({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
      {children}
    </p>
  )
}

function DadosForm({ usuario: atual, email: emailAtual }: { usuario: string; email: string }) {
  const [usuario, setUsuario] = useState(atual)
  const [email, setEmail] = useState(emailAtual)
  const [senhaAtual, setSenhaAtual] = useState("")
  const { salvando, erro, salvar } = useSalvar()
  const mudouEmail = email.trim().toLowerCase() !== emailAtual
  const mudou = usuario !== atual || mudouEmail
  const senhaId = useId()

  return (
    <Panel aria-labelledby="dados-title" className="flex flex-col gap-6">
      <h2 id="dados-title" className="font-display text-3xl font-bold">
        Usuário e e-mail
      </h2>
      <form
        className="flex flex-col gap-5"
        onSubmit={salvar(async () => {
          await atualizarConta({
            ...(usuario !== atual ? { usuario } : {}),
            ...(mudouEmail ? { email, senhaAtual } : {}),
          })
          toast("Conta atualizada.")
        })}
      >
        <Linha label="Usuário" dica="Você entra com ele ou com o e-mail. Sem espaço e sem acento.">
          {(id) => (
            <Input
              id={id}
              value={usuario}
              onChange={(e) => setUsuario(e.target.value.toLowerCase().replace(/\s/g, ""))}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              minLength={3}
              maxLength={32}
              required
              className="h-11"
            />
          )}
        </Linha>
        <Linha label="E-mail" dica="Serve também para recuperar a senha.">
          {(id) => (
            <Input
              id={id}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              className="h-11"
            />
          )}
        </Linha>
        {mudouEmail && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={senhaId}>Senha atual</Label>
            <SenhaInput id={senhaId} value={senhaAtual} onChange={setSenhaAtual} autoComplete="current-password" />
            <p className="text-xs text-muted-foreground">Para trocar o e-mail, confirme a sua senha.</p>
          </div>
        )}
        {erro && <Erro>{erro}</Erro>}
        <Salvar salvando={salvando} disabled={!mudou}>
          Salvar
        </Salvar>
      </form>
    </Panel>
  )
}

function SenhaForm() {
  const [senhaAtual, setSenhaAtual] = useState("")
  const [senhaNova, setSenhaNova] = useState("")
  const { salvando, erro, salvar } = useSalvar()
  const atualId = useId()
  const novaId = useId()
  return (
    <Panel aria-labelledby="senha-title" className="flex flex-col gap-6">
      <div>
        <h2 id="senha-title" className="font-display text-3xl font-bold">
          Senha
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Ao trocar, os outros aparelhos saem da conta. Este continua aberto.
        </p>
      </div>
      <form
        className="flex flex-col gap-5"
        onSubmit={salvar(async () => {
          await atualizarConta({ senhaAtual, senhaNova })
          setSenhaAtual("")
          setSenhaNova("")
          toast("Senha trocada.")
        })}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor={atualId}>Senha atual</Label>
          <SenhaInput id={atualId} value={senhaAtual} onChange={setSenhaAtual} autoComplete="current-password" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={novaId}>Senha nova</Label>
          <SenhaInput id={novaId} value={senhaNova} onChange={setSenhaNova} autoComplete="new-password" />
          <p className="text-xs text-muted-foreground">Pelo menos {SENHA_MIN} caracteres.</p>
        </div>
        {erro && <Erro>{erro}</Erro>}
        <Salvar salvando={salvando}>Trocar a senha</Salvar>
      </form>
    </Panel>
  )
}
