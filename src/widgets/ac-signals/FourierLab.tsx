import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, TAU, Tex, dbV, formatSI, percent, sig, trace, useWidth } from "@/lab"

type Shape = "square" | "saw" | "triangle"
type Scale = "linear" | "db"

const MAX_N = 30
const SAMPLES = 800
/** The readouts quote frequencies for a 1 kHz fundamental. */
const F0 = 1000

/** Fourier sine coefficient of the n-th harmonic, for a wave that swings between −1 and +1. */
function coeff(shape: Shape, n: number): number {
  const odd = n % 2 === 1
  if (shape === "square") return odd ? 4 / (Math.PI * n) : 0
  if (shape === "saw") return ((odd ? 1 : -1) * 2) / (Math.PI * n)
  return odd ? (((n - 1) / 2) % 2 === 0 ? 1 : -1) * (8 / (Math.PI * Math.PI * n * n)) : 0
}

/** Two periods of the ideal wave as corner points. */
const IDEAL: Record<Shape, [number, number][]> = {
  square: [
    [0, 1],
    [0.5, 1],
    [0.5, -1],
    [1, -1],
    [1, 1],
    [1.5, 1],
    [1.5, -1],
    [2, -1],
  ],
  saw: [
    [0, 0],
    [0.5, 1],
    [0.5, -1],
    [1.5, 1],
    [1.5, -1],
    [2, 0],
  ],
  triangle: [
    [0, 0],
    [0.25, 1],
    [0.75, -1],
    [1.25, 1],
    [1.75, -1],
    [2, 0],
  ],
}
/** Mean square of the ideal wave (Parseval: each harmonic of amplitude b carries b²/2 of it). */
const MEAN_SQUARE: Record<Shape, number> = { square: 1, saw: 1 / 3, triangle: 1 / 3 }
const NAME: Record<Shape, string> = { square: "Cuadrada", saw: "Diente de sierra", triangle: "Triangular" }

/** The spectrum: one bar per harmonic. Harmonics above `upTo` are drawn faint: they are not in the sum. */
function SpectrumBars({ amps, upTo, scale }: { amps: number[]; upTo: number; scale: Scale }) {
  const [ref, width] = useWidth<HTMLDivElement>(640)
  const height = 210
  const m = { l: 44, r: 14, t: 26, b: 42 }
  const pw = Math.max(40, width - m.l - m.r)
  const ph = height - m.t - m.b
  const slot = pw / MAX_N
  const barW = Math.max(2, slot * 0.62)
  const db = scale === "db"
  // linear: 0 … 1.4 × the wave's peak; dB: −60 … +5 dB relative to that peak
  const lo = db ? -60 : 0
  const hi = db ? 5 : 1.4
  const yOf = (v: number) => m.t + (1 - (v - lo) / (hi - lo)) * ph
  const base = m.t + ph
  const yTicks = db ? [-60, -40, -20, 0] : [0, 0.5, 1]
  const xTicks = [1, 5, 10, 15, 20, 25, 30]
  const cutX = m.l + upTo * slot
  const cutLeft = cutX > m.l + pw - 100
  return (
    <div ref={ref} className="w-full min-w-0">
      <div className="mb-1 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <svg aria-hidden width="10" height="10" className="shrink-0">
            <rect width="10" height="10" rx="2" fill={trace.voltage} />
          </svg>
          Armónicos sumados
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg aria-hidden width="10" height="10" className="shrink-0">
            <rect width="10" height="10" rx="2" fill="var(--input)" />
          </svg>
          Todavía sin sumar
        </span>
      </div>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Barras con la amplitud de cada armónico" className="block max-w-full select-none">
        <g stroke="var(--border)" strokeWidth="1">
          {yTicks.map((v) => (
            <line key={v} x1={m.l} x2={m.l + pw} y1={yOf(v)} y2={yOf(v)} />
          ))}
        </g>
        <rect x={m.l} y={m.t} width={pw} height={ph} fill="none" stroke="var(--input)" strokeWidth="1" />
        <g className="tabular fill-faint-foreground text-caption">
          {xTicks.map((n) => (
            <text key={n} x={m.l + (n - 0.5) * slot} y={base + 16} textAnchor="middle">
              {n}
            </text>
          ))}
          {yTicks.map((v) => (
            <text key={v} x={m.l - 6} y={yOf(v) + 4} textAnchor="end">
              {sig(v)}
            </text>
          ))}
          <text x={m.l + pw / 2} y={height - 6} textAnchor="middle">
            Armónico n (frecuencia = n × fundamental)
          </text>
          <text x={4} y={14} textAnchor="start">
            {db ? "Amplitud de armónicos (dB; pico de la onda = 0 dB)" : "Amplitud de armónicos (pico de la onda = 1)"}
          </text>
        </g>
        {amps.map((a, k) => {
          const n = k + 1
          const v = db ? (a > 0 ? dbV(a) : -Infinity) : a
          if (!(v > lo)) return null
          const top = yOf(Math.min(v, hi))
          return (
            <rect key={n} x={m.l + (n - 0.5) * slot - barW / 2} y={top} width={barW} height={base - top} rx={Math.min(2, barW / 2)} fill={n <= upTo ? trace.voltage : "var(--input)"}>
              <title>{`Armónico ${n}, amplitud ${sig(a, 3)}`}</title>
            </rect>
          )
        })}
        <line x1={cutX} x2={cutX} y1={m.t} y2={base} stroke="var(--faint-foreground)" strokeWidth="1.25" strokeDasharray="4 4" />
        <text x={cutX + (cutLeft ? -6 : 6)} y={m.t + 14} textAnchor={cutLeft ? "end" : "start"} className="tabular fill-faint-foreground text-caption">
          {`hasta el ${upTo}`}
        </text>
      </svg>
    </div>
  )
}

/** Build a square, sawtooth or triangle wave out of sine waves, one harmonic at a time, and watch its spectrum. */
export function FourierLab() {
  const [shape, setShape] = React.useState<Shape>("square")
  const [upTo, setUpTo] = React.useState(5)
  const [scale, setScale] = React.useState<Scale>("linear")

  const amps = React.useMemo(() => Array.from({ length: MAX_N }, (_, k) => Math.abs(coeff(shape, k + 1))), [shape])
  const synth = React.useMemo(() => {
    const pts: [number, number][] = []
    for (let k = 0; k <= SAMPLES; k++) {
      const x = (2 * k) / SAMPLES // time in periods
      let y = 0
      for (let n = 1; n <= upTo; n++) {
        const b = coeff(shape, n)
        if (b !== 0) y += b * Math.sin(TAU * n * x)
      }
      pts.push([x, y])
    }
    return pts
  }, [shape, upTo])

  // which harmonics are actually in the sum (a square wave has no even ones)
  const included = amps.map((a, k) => (a > 0 && k < upTo ? k + 1 : 0)).filter((n) => n > 0)
  const last = included[included.length - 1]
  const power = included.reduce((sum, n) => sum + amps[n - 1] ** 2 / 2, 0)
  const error = Math.sqrt(Math.max(0, MEAN_SQUARE[shape] - power) / MEAN_SQUARE[shape])
  const listed = included.length <= 4 ? `armónicos ${included.join(", ")}` : `armónicos ${included.slice(0, 3).join(", ")} … ${last}`

  let note: React.ReactNode
  if (shape === "square") {
    if (included.length === 1)
      note = (
        <>
          Solo la fundamental: una senoidal de amplitud 1.27 aproximadamente (<Tex>{String.raw`4/\pi`}</Tex>). Tiene la misma frecuencia que la cuadrada, pero ni una esquina.
        </>
      )
    else if (last < 10) note = `Hasta el armónico ${last}: los flancos se hicieron más abruptos, pero la parte plana todavía ondula. La cuadrada solo tiene armónicos impares: las barras pares están vacías.`
    else note = `Hasta el armónico ${last}: ya se parece mucho a una cuadrada. Los picos a los costados del salto son de un 9 % del salto; con más armónicos no desaparecen, solo se angostan.`
  } else if (shape === "saw") {
    if (included.length === 1)
      note = (
        <>
          Solo la fundamental. El diente de sierra tiene armónicos pares e impares, con amplitud que baja como <Tex>{"1/n"}</Tex>.
        </>
      )
    else if (last < 10) note = `Hasta el armónico ${last}: la rampa ya tomó forma, pero el salto todavía es redondeado. Cuanto más abrupto el salto, más armónicos altos hacen falta.`
    else note = `Hasta el armónico ${last}: la rampa ya es bastante recta. Como en la cuadrada, los picos a los costados del salto no desaparecen al agregar armónicos.`
  } else {
    if (included.length === 1)
      note = (
        <>
          Con la fundamental sola ya se parece mucho a la triangular: la diferencia es de solo {percent(error)}. La triangular no tiene saltos; sus armónicos bajan como <Tex>{"1/n^2"}</Tex> y los altos son muy débiles.
        </>
      )
    else note = `Hasta el armónico ${last}, la diferencia es de solo ${percent(error, 1)}. La triangular solo tiene puntas, sin saltos: con pocos armónicos alcanza.`
  }

  return (
    <Lab
      title="Armar una forma de onda con senoidales"
      hint="Agregá los armónicos de a uno y mirá cómo la suma de arriba se acerca a la forma ideal y qué barras se encienden en el espectro de abajo."
      onReset={() => {
        setShape("square")
        setUpTo(5)
        setScale("linear")
      }}
    >
      <LabStage>
        <Plot
          height={230}
          x={{ min: 0, max: 2, label: "tiempo (períodos)", ticks: [0, 0.5, 1, 1.5, 2] }}
          y={{ min: -1.5, max: 1.5, label: "Tensión (V)", ticks: [-1, 0, 1] }}
          series={[
            { points: IDEAL[shape], label: `${NAME[shape]} ideal`, color: trace.ref, dashed: true },
            { points: synth, label: `Suma de ${included.length} senoidales`, color: trace.voltage },
          ]}
        />
        <div className="mt-4">
          <SpectrumBars amps={amps} upTo={upTo} scale={scale} />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="Forma de onda objetivo">
          <Segmented
            aria-label="Forma de onda objetivo"
            value={shape}
            onValueChange={setShape}
            options={[
              { value: "square", label: "Cuadrada" },
              { value: "saw", label: "Diente de sierra" },
              { value: "triangle", label: "Triangular" },
            ]}
          />
        </ControlField>
        <SliderField label="Hasta qué armónico" value={upTo} onChange={setUpTo} min={1} max={MAX_N} step={1} format={(v) => `${v}.º`} color={trace.voltage} />
        <ControlField label="Eje vertical del espectro">
          <Segmented
            aria-label="Eje vertical del espectro"
            value={scale}
            onValueChange={setScale}
            options={[
              { value: "linear", label: "Lineal" },
              { value: "db", label: "Decibeles" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Sumados" value={`${included.length} senoidales`} sub={listed} color={trace.voltage} />
        <Readout label="Componente más alta" value={formatSI(last * F0, "Hz")} sub="con fundamental de 1 kHz" />
        <Readout label="Diferencia con la forma ideal" value={percent(error, 1)} sub="error cuadrático medio" />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
