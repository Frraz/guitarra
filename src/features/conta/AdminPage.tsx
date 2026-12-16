/**
 * Painel do administrador: código de convite e as contas (criar, editar,
 * trocar a senha, desativar, tornar administrador, apagar).
 */
import { useCallback, useEffect, useId, useState, type FormEvent, type ReactNode } from "react"
import { Navigate } from "react-router"
import {
  KeyRoundIcon,
  LoaderCircleIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  RotateCwIcon,
  ShieldIcon,
  ShieldOffIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { Chip, Page, PageHeader, Panel } from "@/components/layout/Page"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

import {
  apagarConta,
  criarContaAdmin,
  editarConta,
  lerConvite,
  listarContas,
  salvarConvite,
  SENHA_MIN,
  useConta,
  type ContaAdmin,
} from "./api"
import { SenhaInput } from "./SenhaInput"

const dataCurta = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" })

function quando(iso: string | null) {
  if (!iso) return "nunca"
  const d = new Date(iso)
  const dias = Math.floor((Date.now() - d.getTime()) / 86_400_000)
  if (dias <= 0) return "hoje"
  if (dias === 1) return "ontem"
  if (dias < 30) return `há ${dias} dias`
  return dataCurta.format(d)
}

function tamanho(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`
}

type Acao =
  | { tipo: "nova" }
  | { tipo: "editar"; conta: ContaAdmin }
  | { tipo: "senha"; conta: ContaAdmin }
  | { tipo: "apagar"; conta: ContaAdmin }

export function AdminPage() {
  const eu = useConta((s) => s.conta)
  const [contas, setContas] = useState<ContaAdmin[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [acao, setAcao] = useState<Acao | null>(null)

  const carregar = useCallback(() => {
    listarContas()
      .then((lista) => {
        setContas(lista)
        setErro(null)
      })
      .catch((e: Error) => setErro(e.message))
  }, [])

  useEffect(() => {
    if (eu?.admin) carregar()
  }, [eu?.admin, carregar])

  if (!eu?.admin) return <Navigate to="/" replace />

  const muda = async (conta: ContaAdmin, campos: Parameters<typeof editarConta>[1], aviso: string) => {
    try {
      await editarConta(conta.id, campos)
      toast(aviso)
      carregar()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const ordenadas = contas ? [...contas].sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.usuario.localeCompare(b.usuario)) : null

  return (
    <Page width="reading">
      <PageHeader
        title="Administração"
        description="Quem pode usar o Guitarra. Cada conta tem as próprias músicas, gravações, preferências e progresso."
        actions={
          <Button onClick={() => setAcao({ tipo: "nova" })}>
            <PlusIcon data-icon="inline-start" />
            Nova conta
          </Button>
        }
      />

      <Convite />

      <section aria-labelledby="contas-title" className="flex flex-col gap-4">
        <h2 id="contas-title" className="font-display text-3xl font-bold">
          Contas{" "}
          {contas && <span className="text-xl font-semibold text-muted-foreground tabular-nums">{contas.length}</span>}
        </h2>
        {erro && (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível carregar as contas</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center gap-3">
              {erro}
              <Button variant="outline" size="sm" onClick={carregar}>
                <RotateCwIcon data-icon="inline-start" />
                Tentar de novo
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {!ordenadas && !erro && <LoaderCircleIcon className="size-6 animate-spin text-muted-foreground" aria-label="Carregando" />}
        {ordenadas && (
          <ul className="overflow-hidden rounded-2xl border border-border/70 bg-surface-2/70 shadow-panel">
            {ordenadas.map((c) => (
              <li
                key={c.id}
                className={cn(
                  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-border/50 px-5 py-4 last:border-b-0 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]",
                  !c.ativo && "bg-rail/50"
                )}
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className={cn("truncate font-display text-2xl leading-tight font-bold", !c.ativo && "text-muted-foreground")}>
                      {c.usuario}
                    </span>
                    {c.id === eu.id && <Chip className="px-2 py-0 text-xs">você</Chip>}
                    {c.admin && (
                      <Chip tone="accent" className="px-2 py-0 text-xs">
                        administrador
                      </Chip>
                    )}
                    {!c.ativo && <Chip className="px-2 py-0 text-xs text-muted-foreground">desativada</Chip>}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{c.email}</p>
                </div>
                <dl className="col-span-2 row-start-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground md:col-span-1 md:row-start-auto md:flex-col">
                  <div className="flex gap-1.5">
                    <dt>Último acesso</dt>
                    <dd className="text-foreground/85">{quando(c.ultimoAcesso)}</dd>
                  </div>
                  <div className="flex gap-1.5">
                    <dt>Espaço</dt>
                    <dd className="text-foreground/85 tabular-nums">{tamanho(c.espaco)}</dd>
                  </div>
                  <div className="flex gap-1.5">
                    <dt>Desde</dt>
                    <dd className="text-foreground/85">{dataCurta.format(new Date(c.criadoEm))}</dd>
                  </div>
                </dl>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Ações para ${c.usuario}`} className="col-start-2 row-start-1 md:col-start-3">
                      <MoreHorizontalIcon />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-52">
                    <DropdownMenuItem onSelect={() => setAcao({ tipo: "editar", conta: c })}>
                      <PencilIcon />
                      Mudar usuário ou e-mail
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setAcao({ tipo: "senha", conta: c })}>
                      <KeyRoundIcon />
                      Definir senha nova
                    </DropdownMenuItem>
                    {c.id !== eu.id && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() => void muda(c, { admin: !c.admin }, c.admin ? "Deixou de ser administrador." : "Agora é administrador.")}
                        >
                          {c.admin ? <ShieldOffIcon /> : <ShieldIcon />}
                          {c.admin ? "Tirar de administrador" : "Tornar administrador"}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => void muda(c, { ativo: !c.ativo }, c.ativo ? "Conta desativada." : "Conta ativada.")}
                        >
                          <PowerIcon />
                          {c.ativo ? "Desativar" : "Ativar de novo"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => setAcao({ tipo: "apagar", conta: c })}>
                          <Trash2Icon />
                          Apagar conta…
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-muted-foreground">
          Desativar tira a pessoa do app na hora e guarda tudo dela. Apagar remove a conta e todos os dados, sem volta.
        </p>
      </section>

      <NovaConta aberta={acao?.tipo === "nova"} fechar={() => setAcao(null)} criada={carregar} />
      {acao?.tipo === "editar" && <EditarConta conta={acao.conta} fechar={() => setAcao(null)} salva={carregar} />}
      {acao?.tipo === "senha" && <NovaSenha conta={acao.conta} fechar={() => setAcao(null)} />}
      {acao?.tipo === "apagar" && <Apagar conta={acao.conta} fechar={() => setAcao(null)} apagada={carregar} />}
    </Page>
  )
}

// ---------- convite ----------

function Convite() {
  const [dados, setDados] = useState<{ convite: string; origem: "painel" | "env" | null } | null>(null)
  const [codigo, setCodigo] = useState("")
  const [salvando, setSalvando] = useState(false)
  const id = useId()

  useEffect(() => {
    lerConvite()
      .then((d) => {
        setDados(d)
        setCodigo(d.convite)
      })
      .catch((e: Error) => toast.error(e.message))
  }, [])

  const salva = async (valor: string) => {
    setSalvando(true)
    try {
      const d = await salvarConvite(valor)
      setDados(d)
      setCodigo(d.convite)
      toast(d.convite ? "Código de convite salvo." : "Cadastro fechado.")
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  const aberto = Boolean(dados?.convite)
  return (
    <Panel aria-labelledby="convite-title" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="convite-title" className="font-display text-3xl font-bold">
            Código de convite
          </h2>
          <p className="mt-1.5 max-w-[60ch] text-sm text-muted-foreground">
            Quem tiver o código cria a própria conta na tela de entrar. Sem código, só você cria contas, por aqui.
          </p>
        </div>
        {dados && (
          <Chip tone={aberto ? "accent" : "default"} className="text-xs">
            {aberto ? "cadastro aberto com código" : "cadastro fechado"}
          </Chip>
        )}
      </div>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          void salva(codigo.trim())
        }}
      >
        <div className="flex min-w-56 flex-1 flex-col gap-2">
          <Label htmlFor={id}>Código</Label>
          <Input
            id={id}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            maxLength={64}
            autoComplete="off"
            spellCheck={false}
            placeholder="vazio = cadastro fechado"
            className="h-11 font-mono"
            disabled={!dados}
          />
        </div>
        <Button type="submit" className="h-11" disabled={!dados || salvando || codigo.trim() === dados.convite}>
          Salvar código
        </Button>
        {aberto && (
          <Button type="button" variant="outline" className="h-11" disabled={salvando} onClick={() => void salva("")}>
            Fechar cadastro
          </Button>
        )}
      </form>
      {dados?.origem === "env" && (
        <p className="text-xs text-muted-foreground">Este código veio do CONVITE no .env. Salvar aqui passa a valer no lugar dele.</p>
      )}
    </Panel>
  )
}

// ---------- diálogos ----------

function Campo({ label, dica, children }: { label: string; dica?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
      {dica && <p className="text-xs text-muted-foreground">{dica}</p>}
    </div>
  )
}

function useEnvio(fechar: () => void) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const envia = (fn: () => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      await fn()
      fechar()
    } catch (error) {
      setErro((error as Error).message)
    } finally {
      setEnviando(false)
    }
  }
  return { enviando, erro, envia }
}

function Rodape({ enviando, fechar, children }: { enviando: boolean; fechar: () => void; children: ReactNode }) {
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={fechar}>
        Cancelar
      </Button>
      <Button type="submit" disabled={enviando}>
        {enviando && <LoaderCircleIcon className="animate-spin" data-icon="inline-start" />}
        {children}
      </Button>
    </DialogFooter>
  )
}

const Erro = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
    {children}
  </p>
)

const usuarioInput = (id: string, value: string, set: (v: string) => void) => (
  <Input
    id={id}
    value={value}
    onChange={(e) => set(e.target.value.toLowerCase().replace(/\s/g, ""))}
    autoComplete="off"
    autoCapitalize="none"
    spellCheck={false}
    minLength={3}
    maxLength={32}
    required
    className="h-11"
  />
)

function NovaConta({ aberta, fechar, criada }: { aberta: boolean; fechar: () => void; criada: () => void }) {
  const [usuario, setUsuario] = useState("")
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [admin, setAdmin] = useState(false)
  const adminId = useId()
  const limpaEFecha = () => {
    setUsuario("")
    setEmail("")
    setSenha("")
    setAdmin(false)
    fechar()
  }
  const { enviando, erro, envia } = useEnvio(limpaEFecha)
  return (
    <Dialog open={aberta} onOpenChange={(o) => !o && limpaEFecha()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova conta</DialogTitle>
          <DialogDescription>Passe o usuário e a senha para a pessoa. Ela pode trocar a senha depois, em Minha conta.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={envia(async () => {
            await criarContaAdmin({ usuario, email, senha, admin })
            toast(`Conta ${usuario} criada.`)
            criada()
          })}
        >
          <Campo label="Usuário">{(id) => usuarioInput(id, usuario, setUsuario)}</Campo>
          <Campo label="E-mail">
            {(id) => (
              <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="h-11" />
            )}
          </Campo>
          <Campo label="Senha" dica={`Pelo menos ${SENHA_MIN} caracteres.`}>
            {(id) => <SenhaInput id={id} value={senha} onChange={setSenha} autoComplete="new-password" />}
          </Campo>
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor={adminId} className="flex flex-col items-start gap-0.5">
              Administrador
              <span className="text-xs font-normal text-muted-foreground">Também gerencia as contas.</span>
            </Label>
            <Switch id={adminId} checked={admin} onCheckedChange={setAdmin} />
          </div>
          {erro && <Erro>{erro}</Erro>}
          <Rodape enviando={enviando} fechar={limpaEFecha}>
            Criar conta
          </Rodape>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditarConta({ conta, fechar, salva }: { conta: ContaAdmin; fechar: () => void; salva: () => void }) {
  const [usuario, setUsuario] = useState(conta.usuario)
  const [email, setEmail] = useState(conta.email)
  const { enviando, erro, envia } = useEnvio(fechar)
  return (
    <Dialog open onOpenChange={(o) => !o && fechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mudar usuário ou e-mail</DialogTitle>
          <DialogDescription>A pessoa passa a entrar com os dados novos. As músicas e o progresso continuam.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={envia(async () => {
            await editarConta(conta.id, {
              ...(usuario !== conta.usuario ? { usuario } : {}),
              ...(email.trim().toLowerCase() !== conta.email ? { email } : {}),
            })
            toast("Conta atualizada.")
            salva()
          })}
        >
          <Campo label="Usuário">{(id) => usuarioInput(id, usuario, setUsuario)}</Campo>
          <Campo label="E-mail">
            {(id) => (
              <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="h-11" />
            )}
          </Campo>
          {erro && <Erro>{erro}</Erro>}
          <Rodape enviando={enviando} fechar={fechar}>
            Salvar
          </Rodape>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NovaSenha({ conta, fechar }: { conta: ContaAdmin; fechar: () => void }) {
  const [senha, setSenha] = useState("")
  const { enviando, erro, envia } = useEnvio(fechar)
  return (
    <Dialog open onOpenChange={(o) => !o && fechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Senha nova para {conta.usuario}</DialogTitle>
          <DialogDescription>A pessoa sai dos aparelhos onde estava e entra de novo com esta senha.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={envia(async () => {
            await editarConta(conta.id, { senha })
            toast(`Senha de ${conta.usuario} trocada.`)
          })}
        >
          <Campo label="Senha nova" dica={`Pelo menos ${SENHA_MIN} caracteres.`}>
            {(id) => <SenhaInput id={id} value={senha} onChange={setSenha} autoComplete="new-password" autoFocus />}
          </Campo>
          {erro && <Erro>{erro}</Erro>}
          <Rodape enviando={enviando} fechar={fechar}>
            Definir senha
          </Rodape>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Apagar({ conta, fechar, apagada }: { conta: ContaAdmin; fechar: () => void; apagada: () => void }) {
  const [apagando, setApagando] = useState(false)
  return (
    <AlertDialog open onOpenChange={(o) => !o && fechar()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Apagar a conta {conta.usuario}?</AlertDialogTitle>
          <AlertDialogDescription>
            Somem a conta e tudo dela: músicas, gravações, faixas separadas, progressões e progresso ({tamanho(conta.espaco)}).
            Não dá para desfazer. Para só tirar o acesso, use Desativar.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={apagando}
            onClick={async (e) => {
              e.preventDefault()
              setApagando(true)
              try {
                await apagarConta(conta.id)
                toast(`Conta ${conta.usuario} apagada.`)
                apagada()
                fechar()
              } catch (error) {
                toast.error((error as Error).message)
                setApagando(false)
              }
            }}
          >
            Apagar para sempre
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
