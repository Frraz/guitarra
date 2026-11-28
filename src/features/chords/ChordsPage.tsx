import { useState } from "react"
import { useSearchParams } from "react-router"

import { CircleHelpIcon, Maximize2Icon } from "lucide-react"

import {
  EmptyState,
  Field,
  Page,
  PageHeader,
  SectionHeader,
} from "@/components/layout/Page"
import { ChordCard } from "@/components/chord/ChordCard"
import { NotePicker } from "@/components/chord/NotePicker"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { LineTabs, Segmented } from "@/components/ui/segmented"
import { Tabs, TabsContent } from "@/components/ui/tabs"

import { ALL_CHORDS, listChords, prettySymbol } from "./catalog"
import { CHORD_ORDER, CHORDS, type Chord, type ChordQuality } from "./chords"
import { BARRE_QUALITIES, type BarreQuality } from "./shapes"

const BARRE_LABEL: Record<BarreQuality, string> = {
  maior: "Maiores",
  menor: "Menores",
  "7": "Com sétima (7)",
  m7: "Menores com sétima (m7)",
  maj7: "Sétima maior (maj7)",
  sus4: "Suspensos (sus4)",
}

const open = (qualities: ChordQuality[], inversions = false) =>
  ALL_CHORDS.filter(
    (c) =>
      c.family === "aberto" &&
      qualities.includes(c.quality) &&
      (c.bass !== undefined) === inversions
  )

const TABS = [
  { value: "pdf", label: "Abertos" },
  { value: "power", label: "Power chords" },
  { value: "drop-d", label: "Drop D" },
  { value: "pestana", label: "Pestanas" },
] as const

type TabValue = (typeof TABS)[number]["value"]

export function ChordsPage() {
  const [params, setParams] = useSearchParams()
  const tab = (TABS.find((t) => t.value === params.get("aba"))?.value ??
    "pdf") as TabValue
  const [root, setRoot] = useState<number | null>(null)
  const [barreQuality, setBarreQuality] = useState<BarreQuality>("maior")

  const byRoot = (list: Chord[]) =>
    root === null ? list : list.filter((c) => c.root === root)
  const power = byRoot(listChords({ tuning: "padrao", quality: "power" }))
  const dropD = byRoot(
    listChords({ quality: "power" }).filter((c) => c.family === "drop-d")
  )
  const barre = byRoot(
    listChords({ quality: barreQuality }).filter((c) => c.family === "pestana")
  )
  const openCount = byRoot([
    ...CHORD_ORDER.map((id) => CHORDS[id]),
    ...ALL_CHORDS.filter((c) => c.family === "aberto"),
  ]).length

  return (
    <Page>
      <PageHeader
        title="Acordes"
        description="Os acordes abertos, com sétima, suspensos e inversões, e todos os que o app gera: power chords, Drop D e pestanas. Ouça cada um e amplie para ver de perto."
        actions={
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <CircleHelpIcon data-icon="inline-start" />
                Como ler o diagrama
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-[min(36rem,calc(100vw-2rem))] p-5"
            >
              <ChordLegend />
            </PopoverContent>
          </Popover>
        }
      />

      <Tabs
        value={tab}
        onValueChange={(v) => setParams({ aba: v }, { replace: true })}
        className="flex flex-col gap-6"
      >
        <LineTabs
          aria-label="Famílias de acordes"
          value={tab}
          items={TABS.map((t) => ({ value: t.value, label: t.label }))}
        />

        <Field label="Filtrar por nota">
          {(id) => (
            <div aria-labelledby={id} role="group">
              <NotePicker
                value={root}
                onChange={setRoot}
                allowAll
                label="Filtrar por nota"
              />
            </div>
          )}
        </Field>

        <TabsContent value="pdf" className="flex flex-col gap-10 outline-none">
          <ChordGroup
            title="Maiores"
            chords={byRoot([
              ...CHORD_ORDER.map((id) => CHORDS[id]).filter(
                (c) => c.quality === "maior"
              ),
              ...open(["maior"]),
            ])}
          />
          <ChordGroup
            title="Menores"
            chords={byRoot(
              CHORD_ORDER.map((id) => CHORDS[id]).filter(
                (c) => c.quality === "menor"
              )
            )}
          />
          <ChordGroup
            title="Com sétima"
            description="Acrescentam a sétima ao acorde. O 7 (dominante) tem som de blues e pede para resolver no próximo acorde; o m7 e o maj7 soam mais suaves."
            chords={byRoot(open(["7", "m7", "maj7"]))}
          />
          <ChordGroup
            title="Suspensos e com nona"
            description="Trocam ou somam uma nota ao acorde maior. Muito usados no pop-rock e no louvor, quase sempre voltando ao acorde maior."
            chords={byRoot(open(["sus2", "sus4", "add9"]))}
          />
          <ChordGroup
            title="Inversões (outro baixo)"
            description="O acorde é o mesmo, mas a nota mais grave muda. Lê-se D/F♯ como “Ré com baixo em Fá sustenido”. Fazem o baixo caminhar entre os acordes."
            chords={byRoot(open(["maior", "menor"], true))}
          />
          {root !== null && openCount === 0 && (
            <NoChordsForNote onClear={() => setRoot(null)} />
          )}
        </TabsContent>

        <TabsContent
          value="power"
          className="flex flex-col gap-10 outline-none"
        >
          <p className="max-w-[70ch] text-muted-foreground">
            Uma forma só para todos: a raiz (que dá o nome ao acorde) e a
            quinta, duas casas acima na corda de baixo. A terceira nota é a
            mesma raiz, uma oitava acima.
          </p>
          <ChordGroup
            title="Raiz na 6ª corda"
            chords={power.filter((c) => c.id.startsWith("pc-r6"))}
          />
          <ChordGroup
            title="Raiz na 5ª corda"
            chords={power.filter((c) => c.id.startsWith("pc-r5"))}
          />
          <ChordGroup
            title="Raiz na 4ª corda"
            chords={power.filter((c) => c.id.startsWith("pc-r4"))}
          />
        </TabsContent>

        <TabsContent
          value="drop-d"
          className="flex flex-col gap-10 outline-none"
        >
          <p className="max-w-[70ch] text-muted-foreground">
            Com a 6ª corda afinada em Ré (Drop D), o power chord vira um dedo só
            deitado nas três cordas graves. Afine em Drop D no afinador antes de
            tocar.
          </p>
          <ChordGroup title="Um dedo, cordas 6, 5 e 4" chords={dropD} />
        </TabsContent>

        <TabsContent
          value="pestana"
          className="flex flex-col gap-10 outline-none"
        >
          <p className="max-w-[70ch] text-muted-foreground">
            Pestana é o dedo 1 deitado prendendo várias cordas na mesma casa.
            Com ela, os desenhos de Mi e de Lá andam pelo braço e viram qualquer
            acorde maior ou menor.
          </p>
          <Segmented
            aria-label="Tipo de pestana"
            value={barreQuality}
            onValueChange={(v) => setBarreQuality(v as BarreQuality)}
            options={BARRE_QUALITIES.map((q) => ({
              value: q,
              label: BARRE_LABEL[q],
            }))}
          />
          <ChordGroup title={BARRE_LABEL[barreQuality]} chords={barre} />
        </TabsContent>
      </Tabs>
    </Page>
  )
}

function NoChordsForNote({ onClear }: { onClear: () => void }) {
  return (
    <EmptyState
      title="Nenhum acorde aberto nessa nota"
      action={
        <Button variant="outline" onClick={onClear}>
          Mostrar todas as notas
        </Button>
      }
    >
      Os acordes abertos só existem em algumas notas. Para essa, use a aba
      Pestanas ou Power chords.
    </EmptyState>
  )
}

function ChordGroup({
  title,
  description,
  chords,
}: {
  title: string
  description?: string
  chords: Chord[]
}) {
  if (chords.length === 0) return null
  return (
    <section className="flex flex-col gap-4">
      <SectionHeader title={title} description={description} />
      <div className="grid-chords">
        {chords.map((c) => (
          <ZoomableChord key={c.id} chord={c} />
        ))}
      </div>
    </section>
  )
}

/** Cartão com botão de ampliar: abre o acorde grande, para ver de perto e ouvir. */
function ZoomableChord({ chord }: { chord: Chord }) {
  return (
    <Dialog>
      <div className="group/zoom relative">
        <ChordCard
          chord={chord}
          size="md"
          playable
          showPosition
          className="w-full"
        />
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Ampliar ${prettySymbol(chord.symbol)}`}
            className="absolute top-1.5 right-1.5 text-ink/50 hover:bg-ink/10 hover:text-ink focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/zoom:opacity-100"
          >
            <Maximize2Icon />
          </Button>
        </DialogTrigger>
      </div>
      <DialogContent
        className="w-auto max-w-[calc(100%-2rem)] bg-transparent p-0 ring-0 sm:max-w-none"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">{chord.name}</DialogTitle>
        <DialogDescription className="sr-only">
          Diagrama ampliado do acorde.
        </DialogDescription>
        <ChordCard
          chord={chord}
          size="xl"
          playable
          showPosition
          className="w-[min(26rem,calc(100vw-2rem))] shadow-paper"
        />
      </DialogContent>
    </Dialog>
  )
}

/** Como ler o diagrama — explicado com os mesmos símbolos do desenho. */
export function ChordLegend() {
  return (
    <section
      aria-label="Como ler o diagrama"
      className="grid gap-x-8 gap-y-5 text-sm sm:grid-cols-2"
    >
      <LegendItem
        symbol={
          <svg viewBox="0 0 60 24" className="h-6 w-15" aria-hidden>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <line
                key={i}
                x1={5 + i * 10}
                x2={5 + i * 10}
                y1={2}
                y2={22}
                stroke="var(--foreground)"
                strokeWidth={1.6}
              />
            ))}
          </svg>
        }
        title="Cordas"
        text="Da 6ª (Mi grave, à esquerda) até a 1ª (Mi agudo, à direita). O traço grosso no topo é a pestana do braço."
      />
      <LegendItem
        symbol={<span className="size-3.5 rounded-full bg-foreground" />}
        title="Bolinha acima da pestana"
        text="Corda solta: toque sem apertar nada."
      />
      <LegendItem
        symbol={
          <span className="font-display text-2xl leading-none font-bold text-finger">
            x
          </span>
        }
        title="X laranja"
        text="Não toque essa corda."
      />
      <LegendItem
        symbol={
          <span className="grid size-6 place-items-center rounded-full bg-ink text-xs font-extrabold text-finger ring-1 ring-foreground/40">
            1
          </span>
        }
        title="Número"
        text="Dedo que aperta: 1 indicador, 2 médio, 3 anelar, 4 mínimo."
      />
      <LegendItem
        symbol={<span className="font-sans text-base font-bold">5ª</span>}
        title="Casa ao lado"
        text="O desenho começa nessa casa do braço, em vez da primeira."
      />
      <LegendItem
        symbol={
          <span className="flex h-5 w-14 items-center justify-center rounded-full bg-ink text-xs font-extrabold text-finger ring-1 ring-foreground/40">
            1
          </span>
        }
        title="Barra"
        text="Pestana: o dedo fica deitado prendendo todas as cordas que a barra cobre."
      />
    </section>
  )
}

function LegendItem({
  symbol,
  title,
  text,
}: {
  symbol: React.ReactNode
  title: string
  text: string
}) {
  return (
    <div className="flex gap-3">
      <div className="grid h-7 w-16 shrink-0 place-items-center">{symbol}</div>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-muted-foreground">{text}</p>
      </div>
    </div>
  )
}
