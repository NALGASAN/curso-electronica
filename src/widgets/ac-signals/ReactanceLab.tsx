import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, TAU, Tex, clamp, formatSI, sig, trace } from "@/lab"

/** A plain resistor to compare against: its line is flat. */
const R_REF = 1000
const Y_MIN = 0.1
const Y_MAX = 1e7

const ohms = (v: number) => formatSI(v, "Ω")

/** A large multiple in words a reader can take in: "250 veces", "19 000 veces", "2500 millones de veces". */
function many(x: number): string {
  return x >= 1e8 ? `${sig(x / 1e8, 2)} × 10⁸ veces` : x >= 1e4 ? `${sig(x / 1e4, 2)} × 10⁴ veces` : `${sig(x, 2)} veces`
}

/** Reactance of one capacitor and one inductor across frequency, on log-log axes, next to a resistor that doesn't care. */
export function ReactanceLab() {
  const [freq, setFreq] = React.useState(1000)
  const [cap, setCap] = React.useState(100e-9)
  const [ind, setInd] = React.useState(10e-3)

  const xc = (f: number) => 1 / (TAU * f * cap)
  const xl = (f: number) => TAU * f * ind
  const xcNow = xc(freq)
  const xlNow = xl(freq)
  const ratio = xcNow / xlNow

  const hz = formatSI(freq, "Hz")
  let note: string
  if (ratio >= 100) note = `Para estos dos componentes, ${hz} es baja frecuencia: la reactancia capacitiva, ${ohms(xcNow)}, es ${many(ratio)} la inductiva, ${ohms(xlNow)}. A esta frecuencia, la señal pasa fácil por el inductor y difícil por el capacitor.`
  else if (ratio <= 0.01) note = `Para estos dos componentes, ${hz} es alta frecuencia: la reactancia inductiva, ${ohms(xlNow)}, es ${many(1 / ratio)} la capacitiva, ${ohms(xcNow)}. A esta frecuencia, la señal pasa fácil por el capacitor y difícil por el inductor.`
  else note = `A ${hz} las dos reactancias difieren menos de 100 veces (capacitiva ${ohms(xcNow)}, inductiva ${ohms(xlNow)}). La frecuencia en la que se cruzan las dos rectas es la frecuencia de resonancia de la lección 4.`

  return (
    <Lab
      title="Cómo cambian las reactancias con la frecuencia"
      hint="Mové la frecuencia y mirá cómo los puntos recorren las dos rectas; después cambiá el capacitor y el inductor y mirá cómo se desplaza cada recta hacia arriba o abajo. Los dos ejes son logarítmicos."
      onReset={() => {
        setFreq(1000)
        setCap(100e-9)
        setInd(10e-3)
      }}
    >
      <LabStage>
        <Plot
          height={270}
          x={{ min: 10, max: 1e6, log: true, label: "Frecuencia (Hz)" }}
          y={{ min: Y_MIN, max: Y_MAX, log: true, label: "Reactancia (Ω)" }}
          series={[
            { fn: xc, label: "Reactancia Xc", color: trace.second },
            { fn: xl, label: "Reactancia XL", color: trace.third },
            { fn: () => R_REF, label: "Resistencia de 1 kΩ (comparación)", color: trace.ref, dashed: true, width: 1.5 },
          ]}
          lines={[{ x: freq, label: formatSI(freq, "Hz") }]}
          markers={[
            { x: freq, y: clamp(xcNow, Y_MIN, Y_MAX), color: trace.second },
            { x: freq, y: clamp(xlNow, Y_MIN, Y_MAX), color: trace.third },
          ]}
        />
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Frecuencia f" value={freq} onChange={setFreq} min={10} max={1e6} log unit="Hz" />
        <SliderField label="Capacitor C" value={cap} onChange={setCap} min={1e-9} max={10e-6} log snap="E12" unit="F" color={trace.second} />
        <SliderField label="Inductor L" value={ind} onChange={setInd} min={100e-6} max={100e-3} log snap="E12" unit="H" color={trace.third} />
      </LabControls>
      <LabReadouts>
        <Readout label="Reactancia Xc" value={ohms(xcNow)} sub={<Tex>{String.raw`1/(2\pi fC)`}</Tex>} color={trace.second} />
        <Readout label="Reactancia XL" value={ohms(xlNow)} sub={<Tex>{String.raw`2\pi fL`}</Tex>} color={trace.third} />
        <Readout label="Comparación: resistencia" value={ohms(R_REF)} sub="No depende de la frecuencia" color={trace.ref} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
