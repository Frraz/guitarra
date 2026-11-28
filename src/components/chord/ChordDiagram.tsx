import { cn } from "@/lib/utils"
import { FINGER_NAMES, type Chord } from "@/features/chords/chords"
import { diagramBaseFret } from "@/features/chords/shapes"

/**
 * Diagrama de acorde no mesmo estilo do PDF:
 * cordas na vertical (6ª à esquerda), pestana grossa no topo,
 * bolinha preta com o número do dedo em laranja, "x" laranja para corda
 * que não deve soar e bolinha preta acima da pestana para corda solta.
 *
 * Acordes mais acima no braço mostram uma janela de 5 casas com a legenda
 * "Nª casa"; pestanas aparecem como uma barra com o número do dedo.
 */

const STRINGS = 6
const FRETS = 5
const MX = 26
const STRING_GAP = 20
const NUT_Y = 30
const FRET_GAP = 26
const WIDTH = MX * 2 + STRING_GAP * (STRINGS - 1)
const HEIGHT = NUT_Y + FRET_GAP * FRETS + 10

function describe(chord: Chord) {
  const parts = chord.frets.map((fret, i) => {
    const string = `${STRINGS - i}ª corda`
    if (fret === null) return `${string}: não tocar`
    if (fret === 0) return `${string}: solta`
    const finger = chord.fingers[i]
    return `${string}: casa ${fret}, dedo ${finger} (${FINGER_NAMES[finger ?? 0] ?? ""})`
  })
  if (chord.barre) {
    const { fret, finger, from, to } = chord.barre
    parts.unshift(`pestana com o dedo ${finger} na casa ${fret}, da ${STRINGS - from}ª à ${STRINGS - to}ª corda`)
  }
  return parts.join("; ")
}

export function ChordDiagram({ chord, className }: { chord: Chord; className?: string }) {
  const x = (i: number) => MX + i * STRING_GAP
  const lastFretY = NUT_Y + FRET_GAP * FRETS
  const base = diagramBaseFret(chord.frets, FRETS)
  const rowY = (fret: number) => NUT_Y + FRET_GAP * (fret - base + 0.5)
  const barre = chord.barre

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`Acorde ${chord.symbol} (${chord.name}). ${describe(chord)}`}
      className={cn("block h-auto w-full select-none", className)}
    >
      {/* trastes */}
      {Array.from({ length: FRETS }, (_, f) => (
        <line
          key={`fret-${f}`}
          x1={x(0)}
          x2={x(STRINGS - 1)}
          y1={NUT_Y + FRET_GAP * (f + 1)}
          y2={NUT_Y + FRET_GAP * (f + 1)}
          stroke="var(--ink)"
          strokeWidth={2}
        />
      ))}
      {/* cordas */}
      {Array.from({ length: STRINGS }, (_, i) => (
        <line
          key={`string-${i}`}
          x1={x(i)}
          x2={x(i)}
          y1={NUT_Y}
          y2={lastFretY}
          stroke="var(--ink)"
          strokeWidth={2}
        />
      ))}
      {/* pestana do braço (nut) ou primeiro traste da janela */}
      {base === 1 ? (
        <rect x={x(0) - 1} y={NUT_Y - 5} width={STRING_GAP * (STRINGS - 1) + 2} height={6} fill="var(--ink)" />
      ) : (
        <>
          <line x1={x(0)} x2={x(STRINGS - 1)} y1={NUT_Y} y2={NUT_Y} stroke="var(--ink)" strokeWidth={2} />
          <text
            x={x(0) - 12}
            y={rowY(base)}
            dy="0.36em"
            textAnchor="end"
            fontSize={11}
            fontWeight={700}
            fontFamily="var(--font-sans)"
            fill="var(--ink)"
          >
            {base}ª
          </text>
        </>
      )}

      {/* pestana do dedo (barra) */}
      {barre && (
        <g>
          <rect
            x={x(barre.from) - 9}
            y={rowY(barre.fret) - 9}
            width={x(barre.to) - x(barre.from) + 18}
            height={18}
            rx={9}
            fill="var(--ink)"
          />
          <text
            x={(x(barre.from) + x(barre.to)) / 2}
            y={rowY(barre.fret)}
            dy="0.36em"
            textAnchor="middle"
            fontSize={12}
            fontWeight={800}
            fontFamily="var(--font-sans)"
            fill="var(--finger)"
          >
            {barre.finger}
          </text>
        </g>
      )}

      {chord.frets.map((fret, i) => {
        const cx = x(i)
        if (fret === null) {
          return (
            <g key={`m-${i}`} stroke="var(--finger)" strokeWidth={2.6} strokeLinecap="round">
              <line x1={cx - 4.5} y1={NUT_Y - 20} x2={cx + 4.5} y2={NUT_Y - 11} />
              <line x1={cx + 4.5} y1={NUT_Y - 20} x2={cx - 4.5} y2={NUT_Y - 11} />
            </g>
          )
        }
        if (fret === 0) {
          return <circle key={`o-${i}`} cx={cx} cy={NUT_Y - 15} r={5.2} fill="var(--ink)" />
        }
        // coberta pela barra da pestana
        if (barre && fret === barre.fret && chord.fingers[i] === barre.finger && i >= barre.from && i <= barre.to) {
          return null
        }
        const cy = rowY(fret)
        return (
          <g key={`f-${i}`}>
            <circle cx={cx} cy={cy} r={9} fill="var(--ink)" />
            <text
              x={cx}
              y={cy}
              dy="0.36em"
              textAnchor="middle"
              fontSize={12}
              fontWeight={800}
              fontFamily="var(--font-sans)"
              fill="var(--finger)"
            >
              {chord.fingers[i]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
