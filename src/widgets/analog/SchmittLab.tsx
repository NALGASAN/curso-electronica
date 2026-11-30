import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, TAU, fixed, formatSI, trace } from "@/lab"

const VCC = 5
const MID = 2.5
const SWING = 2 // the clean signal is a sine between 0.5 V and 4.5 V
const WINDOW = 40 // ms: two periods
const PERIOD = 20
const SAMPLES = 480
const EXPECTED = 4 // a clean signal crosses the middle four times in two periods

/** One fixed stretch of white noise in −1…1 (same every render, so the picture holds still). */
const NOISE = (() => {
  let seed = 20251124
  return Array.from({ length: SAMPLES + 1 }, () => {
    // mulberry32
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return (((x ^ (x >>> 14)) >>> 0) / 4294967296) * 2 - 1
  })
})()

/** A comparator with two thresholds: it flips high above the upper one and low below the lower one. */
export function SchmittLab() {
  const [hyst, setHyst] = React.useState(0)
  const [noise, setNoise] = React.useState(0.3)

  const upper = MID + hyst / 2
  const lower = MID - hyst / 2

  const { input, output, flips } = React.useMemo(() => {
    const input: [number, number][] = []
    const output: [number, number][] = []
    let high = false
    let flips = 0
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (WINDOW * k) / SAMPLES
      // starts at the bottom of the sine, so the output starts low
      const v = MID - SWING * Math.cos((TAU * t) / PERIOD) + noise * NOISE[k]
      if (!high && v > upper) {
        high = true
        flips++
      } else if (high && v < lower) {
        high = false
        flips++
      }
      input.push([t, v])
      output.push([t, high ? VCC : 0])
    }
    return { input, output, flips }
  }, [noise, upper, lower])

  const extra = flips - EXPECTED
  let tone: "neutral" | "good" | "warn" | "bad"
  let note: string
  if (extra > 0) {
    tone = "bad"
    note = `Cerca del umbral, el ruido hace que la entrada cruce una y otra vez, y la salida conmuta ${extra} veces de más. El microcontrolador va a tomar esos rebotes como muchas pulsaciones o muchos pulsos. ${hyst === 0 ? "Agregá histéresis." : "La histéresis todavía es angosta: seguí subiéndola."}`
  } else if (hyst === 0) {
    tone = "neutral"
    note = "La entrada está limpia: con un solo umbral también conmuta solo 4 veces. Volvé a agregar ruido."
  } else if (hyst < 2 * noise) {
    tone = "warn"
    note = `En este tramo no hubo errores, pero la histéresis (${formatSI(hyst, "V")}) todavía es menor que el ruido pico a pico (${formatSI(2 * noise, "V")}): con otro tramo de ruido puede conmutar mal.`
  } else {
    tone = "good"
    note = `La histéresis de ${formatSI(hyst, "V")} es más ancha que el ruido pico a pico (${formatSI(2 * noise, "V")}): después de cruzar el umbral superior hacia arriba, recién vuelve al bajar hasta el inferior, y el ruido no llega. El precio es que conmuta un poquito más tarde.`
  }

  return (
    <Lab
      title="Disparador Schmitt: comparador con histéresis"
      hint="Con histéresis 0 es un comparador común. Subí la histéresis y mirá cuándo desaparecen los rebotes de la salida."
      onReset={() => {
        setHyst(0)
        setNoise(0.3)
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 0, max: WINDOW, label: "tiempo (ms)" }}
          y={{ min: -0.5, max: 5.5, label: "Tensión (V)", ticks: [0, 1, 2, 3, 4, 5] }}
          series={[
            { points: input, label: "Entrada (con ruido)", color: trace.voltage, width: 1.5 },
            { points: output, label: "Salida", color: trace.second, step: true },
            { fn: () => upper, label: hyst === 0 ? "Umbral" : "Umbrales superior e inferior", color: trace.ref, dashed: true, width: 1.25 },
            { fn: () => lower, color: trace.ref, dashed: true, width: 1.25 },
          ]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="Ancho de histéresis (diferencia entre umbrales)" value={hyst} onChange={setHyst} min={0} max={3} step={0.05} format={(v) => `${fixed(v, 2)} V`} />
        <SliderField label="Amplitud del ruido (pico)" value={noise} onChange={setNoise} min={0} max={0.6} step={0.02} format={(v) => `${fixed(v, 2)} V`} color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="Umbral superior" value={`${fixed(upper, 2)} V`} />
        <Readout label="Umbral inferior" value={`${fixed(lower, 2)} V`} />
        <Readout label="Conmutaciones de la salida" value={`${flips} veces`} color={trace.second} sub={`una señal limpia daría ${EXPECTED}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
