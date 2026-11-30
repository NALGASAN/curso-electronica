import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, fixed, trace } from "@/lab"
import { smoothNoise } from "./shared"

/** The bits being sent, one after another. */
const BITS = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1] as const
/** Waveform samples per bit. */
const SPB = 20
/** Single-ended signalling: 0 V / 3.3 V, receiver threshold half way. */
const V_HIGH = 3.3
const V_TH = V_HIGH / 2
/** Differential pair: each line swings ±1 V around 2.5 V, in opposite directions, so A − B is ±2 V. */
const V_CM = 2.5
const V_SWING = 1
const FIRST_SEED = 1
const Y_AXIS = { min: -5, max: 8, ticks: [-4, 0, 4, 8] }
const X_TICKS = [0, 4, 8, 12, 16]

/** Interference picked up along the cable, scaled so its largest excursion is exactly 1. Repeatable for a given seed. */
function noiseShape(seed: number): number[] {
  const raw: number[] = []
  for (let i = 0; i <= BITS.length * SPB; i++) {
    const t = i / SPB
    raw.push(0.6 * smoothNoise(t * 0.9, seed * 3 + 1) + 0.4 * smoothNoise(t * 2.7, seed * 3 + 2))
  }
  const peak = Math.max(...raw.map(Math.abs)) || 1
  return raw.map((v) => v / peak)
}

/** A row of received bits; the wrong ones are underlined and coloured. */
function BitRow({ label, bits }: { label: string; bits: number[] }) {
  return (
    <div className="flex items-baseline gap-3">
      <span className="w-16 shrink-0 text-caption text-muted-foreground">{label}</span>
      <span className="tabular flex flex-wrap gap-x-2 text-body font-medium">
        {[0, 4, 8, 12].map((g) => (
          <span key={g}>
            {bits.slice(g, g + 4).map((b, k) =>
              b === BITS[g + k] ? (
                <span key={k}>{b}</span>
              ) : (
                <span key={k} className="text-destructive underline decoration-2 underline-offset-4">
                  {b}
                </span>
              ),
            )}
          </span>
        ))}
      </span>
    </div>
  )
}

/**
 * The same interference on a single wire and on a differential pair. On one
 * wire it pushes bits across the threshold; on the pair it lands on both
 * lines alike and drops out of the difference.
 */
export function DifferentialLab() {
  const [amp, setAmp] = React.useState(2.5)
  const [seed, setSeed] = React.useState(FIRST_SEED)

  const shape = React.useMemo(() => noiseShape(seed), [seed])
  const single: [number, number][] = []
  const lineA: [number, number][] = []
  const lineB: [number, number][] = []
  const diff: [number, number][] = []
  shape.forEach((n, i) => {
    const bit = BITS[Math.min(BITS.length - 1, Math.floor(i / SPB))]
    const x = i / SPB
    const swing = bit ? V_SWING : -V_SWING
    const a = V_CM + swing + amp * n
    const b = V_CM - swing + amp * n
    single.push([x, bit * V_HIGH + amp * n])
    lineA.push([x, a])
    lineB.push([x, b])
    diff.push([x, a - b])
  })
  // both receivers look at the middle of each bit
  const centre = (k: number) => k * SPB + SPB / 2
  const singleRx = BITS.map((_, k) => (single[centre(k)][1] > V_TH ? 1 : 0))
  const diffRx = BITS.map((_, k) => (diff[centre(k)][1] > 0 ? 1 : 0))
  const singleErrors = singleRx.filter((b, k) => b !== BITS[k]).length
  const diffErrors = diffRx.filter((b, k) => b !== BITS[k]).length
  const wrong = BITS.map((_, k) => k).filter((k) => singleRx[k] !== BITS[k])

  let tone: "neutral" | "good" | "bad" = "good"
  let note: string
  if (singleErrors > 0) {
    tone = "bad"
    note = `Un solo extremo: el ruido empujó ${singleErrors} bits más allá del umbral de 1.65 V y se leyeron mal (puntos rojos). Diferencial: el mismo ruido se suma a A y a B a la vez y al restar desaparece: ${diffErrors === 0 ? "ningún bit erróneo" : `${diffErrors} bits erróneos`}.`
  } else if (amp > V_TH) {
    tone = "neutral"
    note = `Ruido de ${fixed(amp, 1)} V de pico: ya alcanza para cruzar el umbral del extremo simple, pero en esta tanda justo no coincidió con un instante de muestreo. Probá otra tanda de ruido.`
  } else {
    note = `Ruido de ${fixed(amp, 1)} V de pico: todavía no llega al umbral de la señal de un solo extremo (los niveles alto y bajo están a 1.65 V del umbral); ninguna de las dos falla. Seguí subiendo.`
  }

  return (
    <Lab
      title="Señal de un solo extremo y señal diferencial"
      hint="Las dos formas transmiten los mismos 16 bits con el mismo ruido sobre la línea. Subí el ruido y mirá cuál falla primero."
      onReset={() => {
        setAmp(2.5)
        setSeed(FIRST_SEED)
      }}
    >
      <LabStage>
        <div className="flex flex-col gap-4">
          <Plot
            height={180}
            x={{ min: 0, max: BITS.length, ticks: X_TICKS }}
            y={{ ...Y_AXIS, label: "Un solo extremo: tensión de la línea respecto de masa (V)" }}
            series={[{ points: single, label: "Señal + ruido", color: trace.voltage }]}
            lines={[{ y: V_TH, label: "Umbral de decisión 1.65 V" }]}
            markers={wrong.map((k) => ({ x: k + 0.5, y: single[centre(k)][1], color: trace.power }))}
            ariaLabel="Forma de onda de un solo extremo con ruido"
          />
          <Plot
            height={200}
            x={{ min: 0, max: BITS.length, label: "tiempo (bits)", ticks: X_TICKS }}
            y={{ ...Y_AXIS, label: "Diferencial: tensión de cada línea y su diferencia (V)" }}
            series={[
              { points: lineA, label: "A", color: trace.voltage, width: 1.5 },
              { points: lineB, label: "B", color: trace.second, width: 1.5 },
              { points: diff, label: "A − B (lo único que mira el receptor)", color: trace.good, width: 2.5 },
            ]}
            ariaLabel="Formas de onda del par diferencial A, B con el mismo ruido, y A menos B"
          />
          <div className="flex flex-col gap-1">
            <BitRow label="Enviado" bits={[...BITS]} />
            <BitRow label="Recibido (un solo extremo)" bits={singleRx} />
            <BitRow label="Recibido (diferencial)" bits={diffRx} />
          </div>
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="Amplitud del ruido de modo común (pico)" value={amp} onChange={setAmp} min={0} max={4} step={0.1} unit="V" color={trace.power} />
        <ControlField label="Ruido">
          <Button onClick={() => setSeed((s) => s + 1)}>Otra tanda de ruido</Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Errores un solo extremo" value={`${singleErrors} / ${BITS.length} bits`} color={trace.power} />
        <Readout label="Errores diferencial" value={`${diffErrors} / ${BITS.length} bits`} color={trace.good} />
        <Readout label="Tensión diferencial A − B" value="±2 V" sub="no cambia con el ruido" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
