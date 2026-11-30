import * as React from "react"
import { Capacitor, ControlField, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Port, Readout, Resistor, Schematic, Segmented, SliderField, TAU, Tex, Wire, dbV, fixed, formatSI, percent, sig, trace } from "@/lab"

type Kind = "lp" | "hp"

const DB_FLOOR = -60
const N = 400

/** A large multiple in words a reader can take in: "63 veces", "19 000 veces". */
function many(x: number): string {
  return x >= 1e4 ? `${sig(x / 1e4, 2)} × 10⁴ veces` : `${sig(x, 2)} veces`
}

/** |Vout / Vin| and the phase of Vout relative to Vin (degrees) for a first-order RC filter at f / fc = u. */
function response(kind: Kind, u: number) {
  const gain = (kind === "lp" ? 1 : u) / Math.hypot(1, u)
  const phase = ((kind === "lp" ? -Math.atan(u) : Math.atan(1 / u)) * 180) / Math.PI
  return { gain, phase }
}

/** First-order RC low-pass / high-pass: the Bode plot with the input frequency on it, and what the output looks like in time. */
export function RcFilterLab() {
  const [kind, setKind] = React.useState<Kind>("lp")
  const [r, setR] = React.useState(1500)
  const [c, setC] = React.useState(100e-9)
  const [freq, setFreq] = React.useState(1000)

  const fc = 1 / (TAU * r * c)
  const u = freq / fc
  const { gain, phase } = response(kind, u)
  const gainDb = dbV(gain)
  // rounded for display; "|| 0" turns −0 into 0 so a flat response never reads "−0.0"
  const dbShown = Math.round(gainDb * 10) / 10 || 0
  const phaseShown = Math.round(phase * 10) / 10 || 0

  const { vin, vout } = React.useMemo(() => {
    const vin: [number, number][] = []
    const vout: [number, number][] = []
    const rad = (phase * Math.PI) / 180
    for (let k = 0; k <= N; k++) {
      const x = (2 * k) / N // time in periods of the input
      vin.push([x, Math.sin(TAU * x)])
      vout.push([x, gain * Math.sin(TAU * x + rad)])
    }
    return { vin, vout }
  }, [gain, phase])

  const hz = formatSI(freq, "Hz")
  const fcText = formatSI(fc, "Hz")
  const times = gain >= 0.001 ? `${sig(gain, 3)} veces` : "menos de 0.001 veces"
  const left = gain >= 0.001 ? `queda en ${sig(gain, 3)} veces la entrada` : "ni la milésima parte de la entrada"
  const passed = gain > 0.9995 ? "la salida es casi igual a la entrada" : `la salida es el ${percent(gain, 1)} de la entrada`
  const lp = kind === "lp"
  // how far the input is from the cut-off, on the side where this filter attenuates
  const into = lp ? u : 1 / u

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: string
  if (into <= 0.2) {
    tone = "good"
    note = lp
      ? `${hz} está muy por debajo de la frecuencia de corte, ${fcText}: la reactancia del capacitor es mucho mayor que la resistencia y la señal pasa casi intacta: ${passed}.`
      : `${hz} está muy por encima de la frecuencia de corte, ${fcText}: la reactancia del capacitor es mucho menor que la resistencia y la señal pasa casi intacta: ${passed}.`
  } else if (into < 5) {
    note = `${hz} está cerca de la frecuencia de corte, ${fcText}: la salida es ${times} la entrada (${fixed(dbShown, 1)} dB) y ${lp ? "atrasa" : "adelanta"} ${fixed(Math.abs(phase), 0)}°. Justo en la frecuencia de corte es 0.707 veces y 45°.`
  } else {
    tone = "warn"
    note = lp
      ? `${hz} es ${many(u)} la frecuencia de corte, ${fcText}: ${left}. En este tramo, cada vez que la frecuencia sube 10 veces, la salida baja a 1/10 (−20 dB).`
      : `La frecuencia de corte, ${fcText}, es ${many(1 / u)} ${hz}: ${left}. En este tramo, cada vez que la frecuencia baja 10 veces, la salida baja a 1/10 (−20 dB).`
  }

  /*
   * Schematic, 270 × 160. Signal path along y=50.
   *   Vin port (30, 50), name above it
   *   series part centre (100, 50) → terminals (70, 50) and (130, 50); labels above (baselines y≈20 and 35)
   *   output node (170, 50); Vout port (230, 50), name above it
   *   shunt part centre (170, 100) rot 90 → terminals (170, 70) and (170, 130); labels to its right (x ≥ 186)
   *   ground hangs from (170, 130) down to y=148
   */
  const rText = formatSI(r, "Ω")
  const cText = formatSI(c, "F")

  return (
    <Lab
      title="Simulador de filtro RC"
      hint="Mové la frecuencia de entrada y mirá cómo el punto recorre la curva; después cambiá R o C y mirá cómo se corre la frecuencia de corte fc (línea punteada vertical, donde la curva cae a −3 dB)."
      onReset={() => {
        setKind("lp")
        setR(1500)
        setC(100e-9)
        setFreq(1000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={270} height={160} label={lp ? "Pasabajos RC: la resistencia en serie con la señal y el capacitor de la salida a masa" : "Pasaaltos RC: el capacitor en serie con la señal y la resistencia de la salida a masa"}>
            <Wire
              points={[
                [30, 50],
                [70, 50],
              ]}
            />
            <Wire
              points={[
                [130, 50],
                [230, 50],
              ]}
            />
            <Wire
              points={[
                [170, 50],
                [170, 70],
              ]}
            />
            {lp ? (
              <>
                <Resistor x={100} y={50} label="R" value={rText} />
                <Capacitor x={170} y={100} rot={90} label="C" value={cText} />
              </>
            ) : (
              <>
                <Capacitor x={100} y={50} label="C" value={cText} />
                <Resistor x={170} y={100} rot={90} label="R" value={rText} />
              </>
            )}
            <Junction x={170} y={50} />
            <Ground x={170} y={130} />
            <Port x={30} y={50} label="Vin" side="top" />
            <Port x={230} y={50} label="Vout" side="top" color={trace.voltage} />
          </Schematic>
          <Plot
            height={230}
            x={{ min: 10, max: 1e6, log: true, label: "Frecuencia (Hz)" }}
            y={{ min: DB_FLOOR, max: 10, label: "Ganancia (dB)", ticks: [-60, -40, -20, 0] }}
            series={[{ fn: (f) => dbV(response(kind, f / fc).gain), label: "Salida ÷ entrada", color: trace.voltage }]}
            lines={[{ x: fc, label: `fc ${fcText}` }]}
            markers={[
              { x: fc, y: -3.01, color: trace.ref },
              { x: freq, y: Math.max(gainDb, DB_FLOOR), color: trace.voltage },
            ]}
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="Tipo de filtro">
          <Segmented
            aria-label="Tipo de filtro"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "lp", label: "Pasabajos" },
              { value: "hp", label: "Pasaaltos" },
            ]}
          />
        </ControlField>
        <SliderField label="Frecuencia de entrada f" value={freq} onChange={setFreq} min={10} max={1e6} log unit="Hz" color={trace.voltage} />
        <SliderField label="Resistencia R" value={r} onChange={setR} min={100} max={100e3} log snap="E12" unit="Ω" />
        <SliderField label="Capacitor C" value={c} onChange={setC} min={1e-9} max={10e-6} log snap="E12" unit="F" />
      </LabControls>
      <LabStage>
        <Plot
          height={200}
          x={{ min: 0, max: 2, label: "tiempo (períodos de la entrada)", ticks: [0, 0.5, 1, 1.5, 2] }}
          y={{ min: -1.2, max: 1.2, label: "Tensión (V)", ticks: [-1, -0.5, 0, 0.5, 1] }}
          series={[
            { points: vin, label: "Entrada Vin, 1 V de pico", color: trace.ref, dashed: true },
            { points: vout, label: `Salida Vout, pico ${formatSI(gain, "V")}`, color: trace.voltage },
          ]}
        />
      </LabStage>
      <LabReadouts>
        <Readout label="Frecuencia de corte fc" value={fcText} sub={<Tex>{String.raw`1/(2\pi RC)`}</Tex>} />
        <Readout label="Ganancia" value={times} sub={`${fixed(dbShown, 1)} dB`} color={trace.voltage} />
        <Readout label="Desfase" value={`${fixed(phaseShown, 1)}°`} sub={phaseShown === 0 ? "Casi sincronizadas" : phaseShown < 0 ? "La salida atrasa respecto de la entrada" : "La salida adelanta respecto de la entrada"} />
        <Readout label="Constante de tiempo RC" value={formatSI(r * c, "s")} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
