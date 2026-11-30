import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, OpAmp, Plot, Port, Rail, Readout, Schematic, Segmented, SliderField, TAU, Wire, clamp, dbV, fixed, formatSI, percent, sig, trace } from "@/lab"

const RAIL = 5 // supply rails are ±5 V; the output cannot go past them
const AMP = 3 // input sine amplitude, volts
const PERIOD = 20 // ms (50 Hz)
const WINDOW = 40 // ms shown: two periods
const SAMPLES = 800

type Feed = "plus" | "minus"

const vin = (t: number) => AMP * Math.sin((TAU * t) / PERIOD)
const gainText = (a: number) => (a >= 10000 ? `${sig(a / 10000)} × 10⁴ veces` : `${sig(a)} veces`)

/** An op-amp with no feedback: Vout = A·(V+ − V−), clipped at the rails. With A ≈ 100 000 that is a comparator. */
export function ComparatorLab() {
  const [vref, setVref] = React.useState(1)
  const [gain, setGain] = React.useState(100000)
  const [feed, setFeed] = React.useState<Feed>("plus")

  const output = React.useMemo(() => {
    const pts: [number, number][] = []
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (WINDOW * k) / SAMPLES
      const diff = feed === "plus" ? vin(t) - vref : vref - vin(t)
      pts.push([t, clamp(gain * diff, -RAIL, RAIL)])
    }
    return pts
  }, [vref, gain, feed])

  // share of the time the signal is above the reference
  const above = vref >= AMP ? 0 : vref <= -AMP ? 1 : 0.5 - Math.asin(vref / AMP) / Math.PI
  const positive = feed === "plus" ? above : 1 - above
  const stuck = above === 0 || above === 1
  const linear = RAIL / gain

  let tone: "neutral" | "warn" = "neutral"
  let note: string
  if (gain < 1000) {
    tone = "warn"
    note = `La ganancia a lazo abierto es de solo ${gainText(gain)}: la diferencia de entrada tiene que llegar a ±${formatSI(linear, "V")} para que la salida toque los rieles, y la forma de onda todavía tiene la forma de la entrada. Un operacional real tiene unas 100 000 veces, y esa transición es tan angosta que no se ve.`
  } else if (stuck) {
    note = `La referencia ${vref > 0 ? "supera el máximo de la entrada (+3 V)" : "está por debajo del mínimo de la entrada (−3 V)"}: cuál entrada es mayor nunca cambia, y la salida se queda en ${positive === 1 ? "+5 V" : "−5 V"}.`
  } else if (feed === "plus") {
    note = `Cuando Vin supera ${fixed(vref, 1)} V, la no inversora (+) está por encima de la inversora (−) y la salida salta a +5 V; si está por debajo, cae a −5 V. No hay estados intermedios.`
  } else {
    note = `La señal pasó a la entrada inversora (−): cuando Vin supera ${fixed(vref, 1)} V, la salida cae a −5 V, y solo por debajo pasa a +5 V.`
  }

  return (
    <Lab
      title="Operacional a lazo abierto como comparador"
      hint="Mové la tensión de referencia y mirá dónde conmuta la salida; después bajá la ganancia a lazo abierto y mirá por qué deja de parecer un comparador."
      onReset={() => {
        setVref(1)
        setGain(100000)
        setFeed("plus")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Op-amp centre (134, 85): upper input (94, 71), lower input (94, 99), output (178, 85).
           * Supply pins leave the triangle's sloped edges at x = 134: top edge y ≈ 70, bottom edge y ≈ 100.
           */}
          <Schematic width={262} height={156} label="Operacional sin realimentación: una entrada a la señal y otra a la referencia">
            <Wire points={[[24, 71], [94, 71]]} />
            <Wire points={[[24, 99], [94, 99]]} />
            <Wire points={[[178, 85], [214, 85]]} />
            <Wire points={[[134, 45], [134, 70]]} />
            <Wire points={[[134, 100], [134, 125]]} />
            <Rail x={134} y={45} label="+5 V" />
            <path d="M126 125H142" />
            <Label x={134} y={142}>
              −5 V
            </Label>
            <OpAmp x={134} y={85} plusOnTop={feed === "plus"} />
            <Port x={24} y={71} color={trace.voltage} />
            <Port x={24} y={99} />
            <Port x={214} y={85} label="Vout" color={trace.second} />
            <Label x={56} y={62} color={trace.voltage}>
              Vin
            </Label>
            <Label x={56} y={118} muted>
              Vref = {fixed(vref, 1)} V
            </Label>
          </Schematic>
          <Plot
            height={230}
            x={{ min: 0, max: WINDOW, label: "tiempo (ms)" }}
            y={{ min: -6, max: 6, label: "Tensión (V)", ticks: [-5, -2.5, 0, 2.5, 5] }}
            series={[
              { fn: vin, label: "Entrada Vin", color: trace.voltage },
              { fn: () => vref, label: "Referencia Vref", color: trace.ref, dashed: true },
              { points: output, label: "Salida Vout", color: trace.second },
            ]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Tensión de referencia Vref" value={vref} onChange={setVref} min={-4} max={4} step={0.1} format={(v) => `${fixed(v, 1)} V`} />
        <SliderField label="Ganancia a lazo abierto A" value={gain} onChange={setGain} min={1} max={1000000} log format={gainText} />
        <ControlField label="Vin conectada a">
          <Segmented
            aria-label="Entrada que recibe la señal"
            value={feed}
            onValueChange={setFeed}
            options={[
              { value: "plus", label: "No inversora +" },
              { value: "minus", label: "Inversora −" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Ganancia a lazo abierto" value={gainText(gain)} sub={`${fixed(dbV(gain), 0)} dB`} />
        <Readout label="Diferencia sin saturar" value={`±${formatSI(linear, "V")}`} sub="más que eso, va al riel" />
        <Readout label="Tiempo con salida positiva" value={percent(positive)} color={trace.second} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
