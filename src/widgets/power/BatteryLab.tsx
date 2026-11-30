import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, fixed, formatSI, percent, sig, trace } from "@/lab"
import { V_CUTOFF, formatHours, openCircuitVoltage } from "./battery-model"

const STEPS = 400
const CAPACITY_MAX = 5000

interface Discharge {
  /** [discharged capacity in mAh, volts] */
  open: [number, number][]
  loaded: [number, number][]
  /** Capacity delivered before the terminal voltage reaches the cut-off, mAh. */
  delivered: number
  /** Energy delivered, Wh. */
  energy: number
}

/*
 * Terminal voltage = open-circuit voltage(state of charge) − I × r, followed
 * from full until it reaches the cut-off voltage. The area under the loaded
 * curve is the energy the load actually gets.
 */
function discharge(capacity: number, current: number, r: number): Discharge {
  const open: [number, number][] = []
  const loaded: [number, number][] = []
  let delivered = 0
  let energy = 0
  let done = false
  let prevV = 0
  let prevX = 0
  for (let k = 0; k <= STEPS; k++) {
    const soc = 1 - k / STEPS
    const ocv = openCircuitVoltage(soc)
    const v = ocv - current * r
    const x = (1 - soc) * capacity
    open.push([x, ocv])
    if (!done) {
      if (v <= V_CUTOFF) {
        if (k > 0) {
          // the exact point where the curve crosses the cut-off line
          const xCut = prevX + ((prevV - V_CUTOFF) / (prevV - v)) * (x - prevX)
          loaded.push([xCut, V_CUTOFF])
          energy += (((prevV + V_CUTOFF) / 2) * (xCut - prevX)) / 1000
          delivered = xCut
        }
        done = true
      } else {
        loaded.push([x, v])
        if (k > 0) energy += (((prevV + v) / 2) * (x - prevX)) / 1000
        delivered = x
      }
    }
    prevV = v
    prevX = x
  }
  return { open, loaded, delivered, energy }
}

/** A lithium-ion cell discharging into a constant-current load: terminal voltage against capacity drawn. */
export function BatteryLab() {
  const [current, setCurrent] = React.useState(1)
  const [capacity, setCapacity] = React.useState(2500)
  const [r, setR] = React.useState(0.08)

  const sim = React.useMemo(() => discharge(capacity, current, r), [capacity, current, r])
  const cRate = current / (capacity / 1000)
  const sag = current * r
  const heat = current * current * r
  const fraction = sim.delivered / capacity
  const hours = sim.delivered / 1000 / current
  const dead = sim.delivered <= 0
  const average = dead ? 0 : sim.energy / (sim.delivered / 1000)

  let tone: "neutral" | "warn" | "bad" = "neutral"
  let note: string
  if (dead) {
    tone = "bad"
    note = `${formatSI(current, "A")} por una resistencia interna de ${formatSI(r, "Ω")} producen una caída de ${formatSI(sag, "V")}. Apenas se conecta la carga, la tensión en bornes queda por debajo del corte de ${fixed(V_CUTOFF, 1)} V, la placa de protección corta de inmediato y no sale nada de energía.`
  } else if (fraction < 0.9) {
    tone = "warn"
    note = `La caída de ${formatSI(sag, "V")} en la resistencia interna hace que la tensión toque antes la línea de corte: solo sale el ${percent(fraction)} de la capacidad nominal. El resto sigue en la batería, pero con tanta corriente no se puede sacar.`
  } else if (cRate > 2) {
    tone = "warn"
    note = `Descarga a ${sig(cRate, 2)}C: más que el límite habitual de 1C–2C de las celdas de capacidad; hacen falta celdas de potencia. La resistencia interna disipa ${formatSI(heat, "W")} y la batería calienta bastante.`
  } else {
    note = `Con carga, la tensión en bornes queda ${formatSI(sag, "V")} por debajo de la de vacío (la resistencia interna disipa ${formatSI(heat, "W")}). Al cortar en ${fixed(V_CUTOFF, 1)} V salió el ${percent(fraction)} de la capacidad nominal.`
  }

  return (
    <Lab
      title="Curva de descarga de una batería de litio"
      hint="Subí la corriente de carga o la resistencia interna y mirá cómo baja toda la curva de tensión en bornes y dónde toca antes la línea de corte de 3.0 V."
      onReset={() => {
        setCurrent(1)
        setCapacity(2500)
        setR(0.08)
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 0, max: CAPACITY_MAX, label: "Capacidad entregada (mAh)", ticks: [0, 1000, 2000, 3000, 4000, 5000], format: (v) => String(Math.round(v)) }}
          y={{ min: 2.8, max: 4.4, label: "Tensión (V)", format: (v) => fixed(v, 2) }}
          series={[
            { points: sim.open, label: "Tensión en vacío (circuito abierto)", color: trace.ref, dashed: true, width: 1.5 },
            { points: sim.loaded, label: "Tensión en bornes con carga", color: trace.voltage },
          ]}
          lines={[{ y: V_CUTOFF, label: `Corte ${fixed(V_CUTOFF, 1)} V`, color: trace.power }]}
          markers={dead ? [] : [{ x: sim.delivered, y: V_CUTOFF, label: `${Math.round(sim.delivered)} mAh`, color: trace.voltage }]}
        />
      </LabStage>
      <LabControls columns={3}>
        <SliderField
          label="Corriente de carga"
          value={current}
          onChange={setCurrent}
          min={0.05}
          max={10}
          log
          color={trace.current}
          format={(v) => `${formatSI(v, "A")} (${sig(v / (capacity / 1000), 2)}C)`}
        />
        <SliderField label="Capacidad de la batería" value={capacity} onChange={setCapacity} min={500} max={CAPACITY_MAX} step={100} format={(v) => `${Math.round(v)} mAh`} />
        <SliderField label="Resistencia interna" value={r} onChange={setR} min={0.02} max={0.5} log unit="Ω" />
      </LabControls>
      <LabReadouts>
        <Readout label="Autonomía" value={formatHours(hours)} />
        <Readout label="Capacidad entregada" value={`${Math.round(sim.delivered)} mAh`} sub={`${percent(fraction)} de la capacidad nominal`} />
        <Readout label="Tensión media" value={dead ? "—" : `${fixed(average, 2)} V`} color={trace.voltage} />
        <Readout label="Energía entregada" value={formatSI(sim.energy, "Wh")} sub="tensión media × capacidad" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
