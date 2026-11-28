import { Link, useSearchParams } from "react-router"
import { CheckCircle2Icon } from "lucide-react"

import { Meter, Page, PageHeader } from "@/components/layout/Page"
import { LineTabs } from "@/components/ui/segmented"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import { isDone, usePractice } from "@/stores/practice"
import { useSettings } from "@/stores/settings"
import {
  exerciseCardClass,
  LevelHeader,
  ProgressionGrid,
} from "@/features/progressions/ProgressionsPage"
import { getTrack } from "@/features/progressions/trilhas"
import { useTrackProgress } from "@/features/progressions/use-track-progress"

import { LEAD_TRACKS } from "./library"
import { SUBDIVISION_NAMES, type LeadExercise, type LeadTrack } from "./model"
import { NotesGame } from "./NotesGame"

const TABS = [
  { id: "tecnica", name: "Técnica" },
  { id: "escalas", name: "Escalas" },
  { id: "improviso", name: "Improviso" },
  { id: "notas", name: "Notas do braço" },
] as const

type TabId = (typeof TABS)[number]["id"]

export function SoloPage() {
  const [params, setParams] = useSearchParams()
  const tab: TabId =
    TABS.find((t) => t.id === params.get("aba"))?.id ?? "tecnica"
  const improviso = getTrack("improviso")!
  const improvisoProgress = useTrackProgress(improviso)

  return (
    <Page>
      <PageHeader
        title="Solo"
        description="Técnica e velocidade, escalas no braço inteiro, improviso sobre bases e as notas do braço. Tudo com tablatura, metrônomo e o som junto."
      />

      <Tabs
        value={tab}
        onValueChange={(v) => setParams({ aba: v }, { replace: true })}
        className="flex flex-col gap-8"
      >
        <LineTabs
          aria-label="Áreas do solo"
          value={tab}
          items={TABS.map((t) => ({ value: t.id, label: t.name }))}
        />

        {LEAD_TRACKS.map((track) => (
          <TabsContent
            key={track.id}
            value={track.id}
            className="flex flex-col gap-12 outline-none"
          >
            <LeadTrackView track={track} />
          </TabsContent>
        ))}

        <TabsContent
          value="improviso"
          className="flex flex-col gap-12 outline-none"
        >
          <TrackIntro
            description={improviso.description}
            {...improvisoProgress}
          />
          {improviso.levels.map((level) => (
            <section
              key={level.level}
              aria-labelledby={`im-${level.level}`}
              className="flex flex-col gap-5"
            >
              <LevelHeader level={level} id={`im-${level.level}`} />
              <ProgressionGrid
                progressions={improviso.progressions.filter(
                  (p) => p.level === level.level
                )}
              />
            </section>
          ))}
        </TabsContent>

        <TabsContent value="notas" className="outline-none">
          <NotesGame />
        </TabsContent>
      </Tabs>
    </Page>
  )
}

function TrackIntro({
  description,
  done,
  total,
}: {
  description: string
  done: number
  total: number
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <p className="max-w-[68ch] text-base text-muted-foreground">
        {description}
      </p>
      <span className="flex min-w-56 items-center gap-2 text-sm text-muted-foreground tabular-nums">
        <Meter
          value={done}
          max={total}
          className="flex-1"
          label="Exercícios concluídos"
        />
        {done}/{total}
      </span>
    </div>
  )
}

function LeadTrackView({ track }: { track: LeadTrack }) {
  const bpms = useSettings((s) => s.progressionBpms)
  const mastered = usePractice((s) => s.mastered)
  const done = track.exercises.filter((e) => isDone(e, bpms, mastered)).length
  return (
    <>
      <TrackIntro
        description={track.description}
        done={done}
        total={track.exercises.length}
      />
      {track.levels.map((level) => (
        <section
          key={level.level}
          aria-labelledby={`${track.id}-${level.level}`}
          className="flex flex-col gap-5"
        >
          <LevelHeader level={level} id={`${track.id}-${level.level}`} />
          <ol className="grid-cards">
            {track.exercises
              .filter((e) => e.level === level.level)
              .map((e) => (
                <li key={e.id} className="flex">
                  <LeadCard exercise={e} />
                </li>
              ))}
          </ol>
        </section>
      ))}
    </>
  )
}

function LeadCard({ exercise: e }: { exercise: LeadExercise }) {
  const bpm = useSettings((s) => s.progressionBpms[e.id])
  const mastered = usePractice((s) => Boolean(s.mastered[e.id]))
  const done = mastered || (bpm ?? 0) >= e.bpm.goal
  const current = bpm ?? e.bpm.start
  const progress = Math.min(
    1,
    Math.max(0, (current - e.bpm.start) / Math.max(1, e.bpm.goal - e.bpm.start))
  )
  return (
    <Link to={`/solo/${e.id}`} className={exerciseCardClass}>
      <div className="flex items-baseline gap-3">
        <span className="font-display text-4xl leading-none font-extrabold text-primary tabular-nums">
          {e.id.replace(/^[a-z]+/, "").replace("-", ".")}
        </span>
        <span className="min-w-0 font-display text-2xl leading-tight font-bold">
          {e.title}
        </span>
        {done && (
          <CheckCircle2Icon
            aria-label="Concluído"
            className="ml-auto size-6 shrink-0 self-center text-in-tune"
          />
        )}
      </div>
      <p className="text-sm text-muted-foreground">{e.goal}</p>
      <div className="mt-auto flex flex-col gap-2">
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span>{SUBDIVISION_NAMES[e.subdivision]}</span>
          {e.scaleLabel && <span>{e.scaleLabel}</span>}
          <span className="tabular-nums">
            <span className="font-semibold text-foreground">{current}</span> de{" "}
            {e.bpm.goal} BPM
          </span>
        </p>
        <Meter value={progress} tone={done ? "ok" : "primary"} />
      </div>
    </Link>
  )
}
