import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, formatSI, trace } from "@/lab"

const VDD = 3.3
/** The I²C spec measures rise time from 30 % to 70 % of VDD: t = RC · ln(0.7 / 0.3) ≈ 0.8473 · RC. */
const K_RISE = Math.log(0.7 / 0.3)
/** Low level the spec guarantees, and the current a standard / fast-mode device must be able to sink at it. */
const V_OL = 0.4
const I_SINK_MAX = 3e-3
/** Time window of the plot, ns. */
const T_MAX = 2000

const MODES = {
  std: { name: "Modo estándar", rate: "100 kHz", limit: 1000 },
  fast: { name: "Modo rápido", rate: "400 kHz", limit: 300 },
} as const

/**
 * The rising edge of an I²C line: the pull-up charges the bus capacitance, so
 * the edge is an RC curve. Rise time (30 % → 70 %) must stay under the limit
 * of the chosen speed; too small a resistor instead overloads the drivers.
 */
export function I2cPullupLab() {
  const [r, setR] = React.useState(4700)
  const [cPf, setCPf] = React.useState(100)
  const [mode, setMode] = React.useState<keyof typeof MODES>("std")

  const { name, limit } = MODES[mode]
  const tau = r * cPf * 1e-3 // ns: Ω × pF = 1e-12 s
  const t30 = -Math.log(0.7) * tau
  const t70 = -Math.log(0.3) * tau
  const rise = K_RISE * tau
  const sink = (VDD - V_OL) / r
  const slow = rise > limit
  const overload = sink > I_SINK_MAX

  let tone: "good" | "warn" | "bad" = "good"
  let note = `Tiempo de subida de ${formatSI(rise * 1e-9, "s")}, dentro de los ${limit} ns del ${name}; al llevar a bajo absorbe ${formatSI(sink, "A")}, sin pasar de 3 mA. Estos valores sirven.`
  if (overload) {
    tone = "bad"
    note = `Pull-up demasiado chica: al llevar el bus a bajo, el componente tiene que absorber ${formatSI(sink, "A")}, más que los 3 mA de la norma, y el nivel bajo puede no bajar de 0.4 V.`
  } else if (slow) {
    tone = "warn"
    note = `Tiempo de subida de ${formatSI(rise * 1e-9, "s")}, más que el límite de ${limit} ns del ${name}: el nivel no llega a cruzar el umbral alto antes de que cambie el reloj. Bajá la pull-up o la velocidad.`
  }

  return (
    <Lab
      title="Pull-ups y flanco de subida"
      hint="Apenas un componente suelta la línea, la pull-up carga la capacidad del bus. Ajustá resistencia y capacidad y mirá qué tan lento es el flanco de subida."
      onReset={() => {
        setR(4700)
        setCPf(100)
        setMode("std")
      }}
    >
      <LabStage>
        <Plot
          height={220}
          x={{ min: 0, max: T_MAX, label: "tiempo (ns)", format: (v) => String(Math.round(v)) }}
          y={{ min: 0, max: 4.2, label: "Tensión de SCL (V)", ticks: [0, 1, 2, 3, 4] }}
          series={[{ fn: (t) => VDD * (1 - Math.exp(-t / tau)), label: "Flanco de subida al soltar", color: trace.voltage }]}
          lines={[
            { y: 0.7 * VDD, label: "70%" },
            { y: 0.3 * VDD, label: "30%" },
            { x: t30 + limit, label: "tiene que llegar al 70 % antes de esto", color: slow ? trace.power : trace.good },
          ]}
          markers={[
            { x: t30, y: 0.3 * VDD, color: trace.voltage },
            { x: t70, y: 0.7 * VDD, color: trace.voltage },
          ]}
        />
        <p className="mt-2 text-caption text-muted-foreground">Los dos puntos marcan cuándo la tensión llega al 30 % y al 70 %; el tiempo entre ellos es el tiempo de subida.</p>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Resistencia de pull-up" value={r} onChange={setR} min={470} max={22000} log snap="E12" unit="Ω" />
        <SliderField label="Capacidad del bus" value={cPf} onChange={setCPf} min={10} max={400} step={10} format={(v) => `${v} pF`} />
        <ControlField label="Velocidad">
          <Segmented
            aria-label="Velocidad"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "std", label: "100 kHz" },
              { value: "fast", label: "400 kHz" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label={<>Tiempo de subida <Tex>{String.raw`\approx 0.8473\,RC`}</Tex></>} value={formatSI(rise * 1e-9, "s")} color={trace.voltage} />
        <Readout label={`Límite del ${name}`} value={`${limit} ns`} color={slow ? trace.power : trace.good} sub={slow ? "Se pasa" : "Cumple"} />
        <Readout label="Corriente al llevar a bajo" value={formatSI(sink, "A")} color={trace.current} sub={overload ? "más de 3 mA" : "límite 3 mA"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
