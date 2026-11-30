import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, formatSI, sig, tex, trace } from "@/lab"

/** Typical cells, same numbers as the table in the lesson. */
const PRESETS = [
  { value: "cr2032", label: "CR2032", cap: 220, volt: 3 },
  { value: "aa", label: "AA", cap: 2500, volt: 1.5 },
  { value: "18650", label: "18650", cap: 3000, volt: 3.7 },
  { value: "bank", label: "Power bank", cap: 10000, volt: 3.7 },
]

const HOURS_PER_YEAR = 8760

/** Hours as the unit a person would say, as [number, unit]: min, h, días or años. */
function durationParts(hours: number): [string, string] {
  if (hours < 1) return [sig(hours * 60, 3), "min"]
  if (hours < 48) return [sig(hours, 3), "h"]
  if (hours < HOURS_PER_YEAR) return [sig(hours / 24, 3), "días"]
  return [sig(hours / HOURS_PER_YEAR, 3), "años"]
}
const duration = (hours: number) => durationParts(hours).join(" ")

/** The time axis is logarithmic; its ticks sit on durations people know by heart. */
const TIME_TICKS: [number, string][] = [
  [1 / 60, "1 min"],
  [1, "1 h"],
  [24, "1 d"],
  [720, "30 d"],
  [8760, "1 a"],
  [87600, "10 a"],
  [876000, "100 a"],
]
const timeLabel = (hours: number) => TIME_TICKS.find(([t]) => Math.abs(hours / t - 1) < 1e-9)?.[1] ?? duration(hours)

/** Runtime = capacity ÷ load current, energy = capacity × voltage. The line on the log–log plot is the whole trade-off. */
export function BatteryLifeLab() {
  const [cap, setCap] = React.useState(3000) // mAh
  const [volt, setVolt] = React.useState(3.7) // V
  const [load, setLoad] = React.useState(0.1) // A

  const hours = cap / (load * 1000)
  const energy = (cap / 1000) * volt // Wh
  const power = volt * load // W
  const preset = PRESETS.find((b) => b.cap === cap && b.volt === volt)
  const [n, unit] = durationParts(hours)
  const sum = (
    <>
      <Tex>{`\\frac{${tex.num(sig(cap, 3))}\\,\\mathrm{mAh}}{${tex.si(load, "A")}} = ${tex.num(n)}`}</Tex> {unit}
    </>
  )

  let tone: "neutral" | "warn" = "neutral"
  let note: React.ReactNode
  if (preset?.value === "cr2032" && load > 0.003) {
    // the ideal formula is furthest from the truth here: a coin cell's internal resistance is far too high for this
    tone = "warn"
    note = (
      <>
        {sum}, pero eso es solo lo que da la fórmula. Una pila botón tiene mucha resistencia interna y solo sirve para cargas con corriente media muy baja (unos pocos mA). Con tanta corriente, la tensión cae y la capacidad que realmente entrega es mucho menor que la nominal.
      </>
    )
  } else if (hours < 1) {
    tone = "warn"
    note = (
      <>
        {sum}. Se descarga en menos de 1 hora. Con una descarga tan rápida, la mayoría de las baterías entregan menos que su capacidad nominal y además calientan bastante.
      </>
    )
  } else if (hours > 5 * HOURS_PER_YEAR) {
    tone = "warn"
    note = (
      <>
        {sum}. Es solo un número calculado: una batería pierde carga aunque no se use (autodescarga), así que en la práctica no dura tanto.
      </>
    )
  } else {
    note = (
      <>
        {sum}. La batería guarda {formatSI(energy, "Wh")} de energía y la carga usa {formatSI(power, "Wh")} por hora.
      </>
    )
  }

  return (
    <Lab
      title="Estimación de autonomía"
      hint="Elegí una batería y mové la corriente de carga. Con 10 veces menos corriente, la autonomía es 10 veces mayor."
      onReset={() => {
        setCap(3000)
        setVolt(3.7)
        setLoad(0.1)
      }}
    >
      <LabStage>
        <Plot
          height={230}
          x={{ min: 0.01, max: 2000, log: true, label: "Corriente de carga (mA)", format: (x) => sig(x, 3) }}
          y={{ min: 1 / 60, max: 3e6, log: true, label: "Autonomía (d = días, a = años)", ticks: TIME_TICKS.map(([t]) => t), format: timeLabel }}
          series={[{ fn: (x) => cap / x, label: `Autonomía de una batería de ${sig(cap, 3)} mAh`, color: trace.second }]}
          markers={[{ x: load * 1000, y: hours, label: duration(hours), color: trace.second }]}
        />
      </LabStage>
      <LabControls columns={3}>
        {/* four options don't fit a half-width column on mid-size screens, so the presets get a row of their own */}
        <div className="col-span-full">
          <ControlField label="Baterías comunes">
            <Segmented
              aria-label="Baterías comunes"
              size="sm"
              value={preset?.value ?? ""}
              onValueChange={(id) => {
                const b = PRESETS.find((x) => x.value === id)
                if (!b) return
                setCap(b.cap)
                setVolt(b.volt)
              }}
              options={PRESETS.map((b) => ({ value: b.value, label: b.label }))}
            />
          </ControlField>
        </div>
        <SliderField label="Corriente de carga" value={load} onChange={setLoad} min={0.00001} max={2} log unit="A" color={trace.current} />
        <SliderField label="Capacidad" value={cap} onChange={setCap} min={100} max={20000} log format={(c) => `${sig(c, 3)} mAh`} />
        <SliderField label="Tensión de la batería" value={volt} onChange={setVolt} min={1.2} max={12} step={0.1} unit="V" color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="Autonomía = capacidad ÷ corriente" value={duration(hours)} sub={hours >= 48 ? `${sig(hours, 3)} horas` : undefined} />
        <Readout label="Energía = capacidad × tensión" value={formatSI(energy, "Wh")} />
        <Readout label="Potencia de la carga = tensión × corriente" value={formatSI(power, "W")} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
