import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, clamp, fixed, sig, tex, trace } from "@/lab"

type Kind = "voltage" | "power"

const R_MIN = 0.001
const R_MAX = 1000

/** "2 veces", "0.707 veces", "1/1000": small ratios read better as fractions. */
function times(x: number): string {
  return x >= 0.1 ? `${sig(x, 3)} veces` : `1/${sig(1 / x, 3)}`
}

/** "+6.0 dB" / "−3.0 dB" / "0.0 dB". */
function signedDb(db: number): string {
  const v = Math.round(db * 10) / 10 || 0
  return `${v > 0 ? "+" : ""}${fixed(v, 1)} dB`
}

/** What a round dB value means, when the current value is close to one. */
const LANDMARKS: [number, string][] = [
  [0, "0 dB es 1 vez: ni amplifica ni atenúa."],
  [3, "+3 dB: el doble de potencia; la tensión, 1.41 veces."],
  [-3, "−3 dB: la mitad de potencia; la tensión queda en 0.707 veces. La frecuencia de corte de un filtro RC se define en este punto."],
  [6, "+6 dB: el doble de tensión; la potencia, 4 veces."],
  [-6, "−6 dB: la mitad de tensión; la potencia queda en 1/4."],
  [10, "+10 dB: 10 veces la potencia; la tensión, unas 3.16 veces."],
  [-10, "−10 dB: la potencia queda en 1/10; la tensión, unas 0.316 veces."],
  [20, "+20 dB: 10 veces la tensión; 100 veces la potencia."],
  [-20, "−20 dB: la tensión queda en 1/10; la potencia, en 1/100."],
  [40, "+40 dB: 100 veces la tensión; 10 000 veces la potencia."],
  [-40, "−40 dB: la tensión queda en 1/100; la potencia, en una diezmilésima."],
  [60, "+60 dB: 1000 veces la tensión; un millón de veces la potencia."],
  [-60, "−60 dB: la tensión queda en 1/1000; la potencia, en una millonésima."],
]

/** Ratio ↔ decibels, for voltage ratios (20·log) and power ratios (10·log). The two sliders are the same position on two scales. */
export function DecibelLab() {
  const [kind, setKind] = React.useState<Kind>("voltage")
  const [ratio, setRatio] = React.useState(2)

  const k = kind === "voltage" ? 20 : 10
  const db = k * Math.log10(ratio)
  // the same dB figure, read as a voltage ratio and as a power ratio (power ∝ voltage²)
  const vRatio = kind === "voltage" ? ratio : Math.sqrt(ratio)
  const pRatio = kind === "voltage" ? ratio * ratio : ratio

  const landmark = LANDMARKS.find(([v]) => Math.abs(db - v) < 0.25)
  const note = landmark
    ? landmark[1]
    : `${signedDb(db)}: la tensión es ${times(vRatio)} la original y la potencia, ${times(pRatio)} la original. ${db > 0 ? "Los dB positivos indican amplificación." : "Los dB negativos indican atenuación."}`

  return (
    <Lab
      title="Conversión entre veces y decibeles"
      hint="Los dos controles son dos escalas de la misma posición: la de arriba en veces (escala logarítmica) y la de abajo en dB (escala uniforme). Alterná entre relación de tensión y de potencia y mirá cuántos dB corresponden a las mismas veces."
      onReset={() => {
        setKind("voltage")
        setRatio(2)
      }}
    >
      <LabStage>
        <Plot
          height={240}
          x={{ min: R_MIN, max: R_MAX, log: true, label: "Veces", ticks: [0.01, 1, 100], format: (v) => `×${sig(v, 3)}` }}
          y={{ min: -60, max: 60, label: "Decibeles (dB)", ticks: [-60, -40, -20, 0, 20, 40, 60] }}
          series={[
            { fn: (x) => 20 * Math.log10(x), label: "Relación de tensión: 20·lg(veces)", color: trace.voltage, dashed: kind !== "voltage", width: kind === "voltage" ? 2.5 : 1.5 },
            { fn: (x) => 10 * Math.log10(x), label: "Relación de potencia: 10·lg(veces)", color: trace.power, dashed: kind !== "power", width: kind === "power" ? 2.5 : 1.5 },
          ]}
          lines={[{ x: ratio }, { y: db }]}
          markers={[{ x: ratio, y: db, color: kind === "voltage" ? trace.voltage : trace.power }]}
        />
      </LabStage>
      <LabControls columns={1}>
        <ControlField label="Estas veces se refieren a">
          <Segmented
            aria-label="Estas veces se refieren a"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "voltage", label: "Relación de tensión" },
              { value: "power", label: "Relación de potencia" },
            ]}
          />
        </ControlField>
        <SliderField label="Veces" value={ratio} onChange={setRatio} min={R_MIN} max={R_MAX} log format={(v) => `× ${sig(v, 3)}`} />
        <SliderField
          label="Decibeles"
          value={db}
          onChange={(v) => setRatio(clamp(Number((10 ** (v / k)).toPrecision(4)), R_MIN, R_MAX))}
          min={-3 * k}
          max={3 * k}
          step={0.5}
          format={signedDb}
        />
      </LabControls>
      <LabReadouts>
        <Readout label="Valor en dB" value={signedDb(db)} sub={<Tex>{String.raw`${k} \lg ${tex.num(sig(ratio, 3))}`}</Tex>} />
        <Readout label="Equivale en tensión" value={times(vRatio)} color={trace.voltage} />
        <Readout label="Equivale en potencia" value={times(pRatio)} color={trace.power} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
