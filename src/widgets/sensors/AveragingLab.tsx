import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Tex, fixed, percent, trace } from "@/lab"
import { gaussianNoise, stdDev } from "./noise"

/** Samples drawn on screen. */
const SHOWN = 200
/** Longest averaging window (2^6). */
const MAX_N = 64
/** The true temperature jumps at this sample, to show what averaging costs. */
const STEP_AT = 70
const T_BEFORE = 25
const T_AFTER = 27

// One fixed noise record (standard deviation ≈ 1). The first MAX_N samples are
// history from before the plot starts, so every averaging window is full.
const NOISE = gaussianNoise(2024, 4096)
const NOISE_STD = stdDev(NOISE)

/** Standard deviation of the N-sample moving average of the record, measured for N = 1, 2, 4 … 64. */
const AVERAGED_STD = [0, 1, 2, 3, 4, 5, 6].map((k) => {
  const n = 2 ** k
  const out: number[] = []
  let sum = 0
  for (let i = 0; i < NOISE.length; i++) {
    sum += NOISE[i]
    if (i >= n) sum -= NOISE[i - n]
    if (i >= n - 1) out.push(sum / n)
  }
  return stdDev(out)
})

const truth = (i: number) => (i < STEP_AT ? T_BEFORE : T_AFTER)

/**
 * Noisy readings and their moving average: more samples per average means
 * less jitter (≈ 1/√N), and a slower answer when the real value changes.
 */
export function AveragingLab() {
  const [sigma, setSigma] = React.useState(0.4)
  const [k, setK] = React.useState(4)
  const n = 2 ** k

  const { rawPts, avgPts } = React.useMemo(() => {
    // reading number i (i may be negative: readings taken before the plot starts)
    const reading = (i: number) => truth(i) + sigma * NOISE[i + MAX_N]
    const rawPts: [number, number][] = []
    const avgPts: [number, number][] = []
    for (let i = 0; i < SHOWN; i++) {
      let sum = 0
      for (let j = i - n + 1; j <= i; j++) sum += reading(j)
      rawPts.push([i, reading(i)])
      avgPts.push([i, sum / n])
    }
    return { rawPts, avgPts }
  }, [sigma, n])

  const rawJitter = sigma * NOISE_STD
  const avgJitter = sigma * AVERAGED_STD[k]
  const ratio = AVERAGED_STD[k] / NOISE_STD
  const theory = 1 / Math.sqrt(n)

  const note =
    sigma === 0
      ? "Ruido en 0: promediar no aporta nada y solo queda el costo de responder más lento."
      : n === 1
        ? "Sin promedio: cada lectura trae todo el ruido, pero si la temperatura real cambia, la lectura la sigue al instante."
        : (
          <>
            Con {n} lecturas promediadas la oscilación baja al {percent(ratio)} (teórico <Tex>{String.raw`1/\sqrt{${n}} = ${percent(theory).replace("%", String.raw`\%`)}`}</Tex>). El costo es responder más lento: en la muestra {STEP_AT} la temperatura sube 2 °C de golpe y el promedio tarda {n} muestras más en alcanzarla.
          </>
        )

  return (
    <Lab
      title="Promediar varias muestras"
      hint="La línea fina es cada lectura cruda; la gruesa, el promedio de las últimas N. Subí N y mirá cómo baja la oscilación y cuánto tarda en seguir un salto de temperatura."
      onReset={() => {
        setSigma(0.4)
        setK(4)
      }}
    >
      <LabStage>
        <Plot
          height={240}
          x={{ min: 0, max: SHOWN, label: "Muestra (n.º)" }}
          y={{ min: 22, max: 30, label: "Lectura (°C)" }}
          series={[
            { points: rawPts, label: "Lectura cruda", color: trace.second, width: 1 },
            { points: avgPts, label: `Promedio de las últimas ${n}`, color: trace.voltage, width: 2.5 },
            {
              points: [
                [0, T_BEFORE],
                [STEP_AT, T_AFTER],
                [SHOWN, T_AFTER],
              ],
              step: true,
              label: "Temperatura real",
              color: trace.ref,
              dashed: true,
            },
          ]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="Ruido (desvío estándar)" value={sigma} onChange={setSigma} min={0} max={1} step={0.05} format={(v) => `${fixed(v, 2)} °C`} color={trace.second} />
        <SliderField label="Cantidad de lecturas N" value={k} onChange={setK} min={0} max={6} step={1} format={(v) => `${2 ** v}`} color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="Oscilación cruda" value={`±${fixed(rawJitter, 2)} °C`} color={trace.second} />
        <Readout label="Oscilación promediada" value={`±${fixed(avgJitter, 2)} °C`} color={trace.voltage} />
        <Readout label="Baja a" value={percent(ratio)} sub={
            <>
              teórico <Tex>{String.raw`1/\sqrt{${n}} = ${percent(theory).replace("%", String.raw`\%`)}`}</Tex>
            </>
          } />
        <Readout label="Tarda en seguir" value={`${n} muestras`} />
      </LabReadouts>
      <LabNote tone={n >= 32 && sigma > 0 ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
