import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, TAU, Tex, formatSI, sig, tex, trace } from "@/lab"

type Shape = "sine" | "square" | "triangle"

/** The screen always shows the same 4 ms, so a higher frequency packs more cycles into it. */
const WINDOW_MS = 4

const volts = (v: number) => formatSI(v, "V")

/** The waveform as [time in ms, volts]. Square and triangle waves get exact corner points so edges stay sharp. */
function waveform(shape: Shape, amp: number, offset: number, freq: number, duty: number): [number, number][] {
  const period = 1000 / freq
  const pts: [number, number][] = []
  if (shape === "sine") {
    const n = 800
    for (let k = 0; k <= n; k++) {
      const t = (WINDOW_MS * k) / n
      pts.push([t, offset + amp * Math.sin((TAU * t) / period)])
    }
    return pts
  }
  if (shape === "triangle") {
    // a corner every quarter period: centre, top, centre, bottom … (the plot clips what runs past the window)
    const levels = [0, 1, 0, -1]
    for (let k = 0; (k - 1) * (period / 4) < WINDOW_MS; k++) pts.push([(k * period) / 4, offset + amp * levels[k % 4]])
    return pts
  }
  const hi = offset + amp
  const lo = offset - amp
  for (let k = 0; k * period < WINDOW_MS; k++) {
    const t0 = k * period
    const fall = t0 + duty * period
    pts.push([t0, hi], [fall, hi], [fall, lo], [t0 + period, lo])
  }
  return pts
}

/** A function generator feeding a scope: pick a shape, set amplitude / frequency / offset, read Vpp, RMS, period and mean. */
export function WaveformLab() {
  const [shape, setShape] = React.useState<Shape>("sine")
  const [amp, setAmp] = React.useState(3)
  const [freq, setFreq] = React.useState(500)
  const [offset, setOffset] = React.useState(0)
  const [dutyPct, setDutyPct] = React.useState(50)

  const duty = dutyPct / 100
  const points = React.useMemo(() => waveform(shape, amp, offset, freq, duty), [shape, amp, offset, freq, duty])

  const vmax = offset + amp
  const vmin = offset - amp
  // mean = the DC part; the AC part's RMS depends on the shape; the two add like the sides of a right triangle
  const mean = shape === "square" ? offset + amp * (2 * duty - 1) : offset
  const acRms = shape === "sine" ? amp / Math.SQRT2 : shape === "triangle" ? amp / Math.sqrt(3) : 2 * amp * Math.sqrt(duty * (1 - duty))
  const rms = Math.hypot(mean, acRms)
  const period = 1 / freq

  const unipolar = vmin >= -1e-9
  const rmsHint =
    amp === 0
      ? "En continua, el valor eficaz es la propia tensión"
      : Math.abs(mean) > 1e-9
        ? `de los cuales ${volts(acRms)} son la parte alterna`
        : shape === "sine"
          ? "amplitud × 0.707"
          : shape === "triangle"
            ? "amplitud × 0.577"
            : "cuadrada: igual a la amplitud"

  let tone: "neutral" | "good" = "neutral"
  let note: React.ReactNode
  if (amp === 0) {
    note = `Con amplitud 0, la forma de onda es una línea plana: es una continua de ${volts(offset)}; la tensión ya no cambia con el tiempo.`
  } else if (unipolar && vmax <= 3.3 + 1e-9) {
    tone = "good"
    note = "Toda la forma de onda está entre 0 y 3.3 V, sin tensiones negativas: se puede llevar directo al ADC de un microcontrolador de 3.3 V."
  } else if (shape === "square") {
    note = `La cuadrada pasa el ${sig(dutyPct, 3)} % del período en ${volts(vmax)} y el resto en ${volts(vmin)}, así que el valor medio es ${volts(mean)}.`
  } else if (unipolar) {
    note = `El nivel de continua sube toda la forma de onda por encima de 0 V: la tensión sigue oscilando, pero ya no cambia de signo. El valor eficaz, ${volts(rms)}, incluye también la parte continua.`
  } else if (offset !== 0) {
    note = `La forma de onda oscila alrededor de ${volts(offset)}, y ese nivel de continua es su valor medio. El valor eficaz, ${volts(rms)}, combina la parte continua y la alterna.`
  } else if (shape === "sine") {
    note = (
      <>
        El valor eficaz de una senoidal es 0.707 veces la amplitud: <Tex>{String.raw`${tex.si(amp, "V")} \times 0.707 = ${tex.si(rms, "V")}`}</Tex>. Calienta una resistencia lo mismo que una continua de {volts(rms)}.
      </>
    )
  } else {
    note = (
      <>
        El valor eficaz de una triangular es 0.577 veces la amplitud: <Tex>{String.raw`${tex.si(amp, "V")} \times 0.577 = ${tex.si(rms, "V")}`}</Tex>. Con la misma amplitud, calienta menos que una senoidal.
      </>
    )
  }

  return (
    <Lab
      title="Simulador de parámetros de forma de onda"
      hint="Cambiá la forma de onda y ajustá amplitud, frecuencia y nivel de continua. Las dos líneas punteadas horizontales marcan el máximo y el mínimo: su separación es el pico a pico. La línea vertical marca un período."
      onReset={() => {
        setShape("sine")
        setAmp(3)
        setFreq(500)
        setOffset(0)
        setDutyPct(50)
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 0, max: WINDOW_MS, label: "tiempo (ms)" }}
          y={{ min: -8, max: 8, label: "Tensión (V)", ticks: [-8, -4, 0, 4, 8] }}
          series={[
            { points, label: "Tensión", color: trace.voltage },
            {
              points: [
                [0, mean],
                [WINDOW_MS, mean],
              ],
              label: "Valor medio",
              color: trace.second,
              dashed: true,
              width: 1.5,
            },
          ]}
          lines={amp > 0 ? [{ x: period * 1000, label: `Período ${formatSI(period, "s")}` }, { y: vmax, label: `Máximo ${volts(vmax)}` }, { y: vmin }] : []}
        />
      </LabStage>
      <LabControls>
        <ControlField label="Forma de onda">
          <Segmented
            aria-label="Forma de onda"
            value={shape}
            onValueChange={setShape}
            options={[
              { value: "sine", label: "Senoidal" },
              { value: "square", label: "Cuadrada" },
              { value: "triangle", label: "Triangular" },
            ]}
          />
        </ControlField>
        <SliderField label="Amplitud (pico)" value={amp} onChange={setAmp} min={0} max={5} step={0.05} unit="V" color={trace.voltage} />
        <SliderField label="Frecuencia" value={freq} onChange={setFreq} min={250} max={2500} step={50} unit="Hz" />
        <SliderField label="Nivel de continua" value={offset} onChange={setOffset} min={-3} max={3} step={0.05} unit="V" color={trace.second} />
        <SliderField label="Ciclo de trabajo (solo para la cuadrada)" value={dutyPct} onChange={setDutyPct} min={5} max={95} step={1} unit="%" disabled={shape !== "square"} />
      </LabControls>
      <LabReadouts>
        <Readout label="Pico a pico" value={volts(2 * amp)} sub={`de ${volts(vmin)} a ${volts(vmax)}`} color={trace.voltage} />
        <Readout label="Valor eficaz" value={volts(rms)} sub={rmsHint} />
        <Readout label="Período" value={formatSI(period, "s")} sub={<Tex>{`1/${tex.si(freq, "Hz")}`}</Tex>} />
        <Readout label="Valor medio" value={volts(mean)} sub={shape === "square" ? "depende del ciclo de trabajo" : "igual al nivel de continua"} color={trace.second} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
