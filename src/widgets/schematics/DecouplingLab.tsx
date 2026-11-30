import * as React from "react"
import { Capacitor, Inductor, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Schematic, SliderField, Source, Tex, Wire, formatSI, percent, rk4, tex, trace } from "@/lab"

/*
 * Simplified model of a chip's supply pin.
 *
 *   regulator (ideal 3.3 V) ── R_S ── L (supply trace) ──┬── node v (the chip's VDD pin)
 *                                                        ├── C_DIE (the chip's own capacitance)
 *                                                        ├── ESR ── C (decoupling capacitor)
 *                                                        └── i_chip(t) (the chip, a current pulse)
 *
 *   L di/dt = V0 − R_S·i − v
 *   C_DIE dv/dt = i − i_chip − (v − vc) / ESR
 *   C dvc/dt = (v − vc) / ESR
 *
 * Integrated with RK4 at 0.02 ns (the ESR × C_DIE corner is 0.06 ns), sampled every 1 ns.
 * The capacitor's own inductance (ESL) and the trace between it and the pin are left out.
 */
const V0 = 3.3
const R_S = 0.3
const C_DIE = 2e-9
const ESR = 0.03
/** The pulse: starts at 20 ns, 2 ns edges, 40 ns flat top. */
const T0 = 20e-9
const TR = 2e-9
const TW = 40e-9
const T_END = 300e-9
const H = 0.02e-9
const PER_SAMPLE = 50
/** Slider floor that means "no capacitor fitted". */
const NONE = 1e-9

function pulse(t: number, amp: number) {
  if (t < T0) return 0
  if (t < T0 + TR) return (amp * (t - T0)) / TR
  if (t < T0 + TR + TW) return amp
  if (t < T0 + 2 * TR + TW) return amp * (1 - (t - T0 - TR - TW) / TR)
  return 0
}

/** Pin voltage over time, in [ns, V] pairs, plus its lowest and highest value. */
function simulate(c: number, l: number, amp: number) {
  const f = (t: number, [i, v, vc]: number[]) => {
    const ic = c > 0 ? (v - vc) / ESR : 0
    return [(V0 - R_S * i - v) / l, (i - pulse(t, amp) - ic) / C_DIE, c > 0 ? ic / c : 0]
  }
  let y = [0, V0, V0]
  let t = 0
  let min = V0
  let max = V0
  const points: [number, number][] = [[0, V0]]
  const steps = Math.round(T_END / H)
  for (let k = 1; k <= steps; k++) {
    y = rk4(f, t, y, H)
    t = k * H
    min = Math.min(min, y[1])
    max = Math.max(max, y[1])
    if (k % PER_SAMPLE === 0) points.push([t * 1e9, y[1]])
  }
  return { points, min, max }
}

/** A chip draws a sudden current pulse; the decoupling capacitor and the supply trace decide how far its pin voltage dips. */
export function DecouplingLab() {
  const [cap, setCap] = React.useState(100e-9)
  const [l, setL] = React.useState(10e-9)
  const [amp, setAmp] = React.useState(0.1)

  const none = cap < NONE * 1.1
  const c = none ? 0 : cap
  const { points, min, max } = React.useMemo(() => simulate(c, l, amp), [c, l, amp])
  const drop = V0 - min
  const over = max - V0
  const share = drop / V0
  const charge = amp * (TW + TR)
  const tone = share <= 0.05 ? "good" : share <= 0.1 ? "warn" : "bad"

  let note: string
  if (tone === "good") {
    note = none
      ? `No hay capacitor de desacople, pero el pulso es de apenas ${formatSI(amp, "A")} y la inductancia de ${formatSI(l, "H")}: cae ${formatSI(drop, "V")}, todavía dentro del 5 %. Con un poco más de corriente ya no aguanta.`
      : `El capacitor de ${formatSI(c, "F")} cubrió el pico: el pin cayó apenas ${formatSI(drop, "V")} (${percent(share, 1)}) y el chip ni se entera.`
  } else if (tone === "warn") {
    note = `El pin cayó ${formatSI(drop, "V")}, más del 5 % de 3.3 V. ${none ? "Probá con un 100 nF." : "Poné un capacitor más grande o acercá el regulador al chip."}`
  } else {
    note = `El pin cayó a ${formatSI(Math.max(0, min), "V")}, un ${percent(share)} menos. ${none ? "Toda la corriente tiene que venir por la pista, y la inductancia la frena." : "El capacitor es muy chico para un pico tan grande."} El chip se puede resetear y el ADC también se desordena.`
  }
  if (over > 0.05 * V0) note += ` Cuando la corriente se corta, la tensión todavía sube hasta ${formatSI(max, "V")}: la inductancia de la pista y el capacitor oscilan.`

  return (
    <Lab
      title="Simulación de desacople"
      hint="A los 20 ns el chip pide de golpe un pico de corriente. Llevá el capacitor a «Sin capacitor», subí la inductancia de la pista y la corriente, y mirá la tensión en el pin."
      onReset={() => {
        setCap(100e-9)
        setL(10e-9)
        setAmp(0.1)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Source (40, 95) rot 90: + at (40, 65), − at (40, 125); text right from x 62.
            Trace inductor (95, 40): (65…125); wires (40, 65)–(40, 40)–(65, 40) and (125, 40)–(250, 40)–(250, 65); junction (150, 40).
            Decoupling cap (150, 95): (150, 65…125), wire (150, 40)–(150, 65); text right from x 170.
            Chip as a current source (250, 95): (250, 65…125), arrow down; text right from x 272.
            Return wire (40, 125)–(40, 150)–(250, 150)–(250, 125), with (150, 125)–(150, 150) and a junction at (150, 150).
            "VDD" node name at (200, 32).
          */}
          <Schematic width={320} height={165} label="El regulador alimenta al chip por la inductancia de la pista; junto al pin de alimentación del chip hay un capacitor de desacople a masa">
            <Wire points={[[40, 65], [40, 40], [65, 40]]} />
            <Wire points={[[125, 40], [250, 40], [250, 65]]} />
            <Junction x={150} y={40} />
            <Wire points={[[150, 40], [150, 65]]} dashed={none} />
            <Wire points={[[40, 125], [40, 150], [250, 150], [250, 125]]} />
            <Wire points={[[150, 125], [150, 150]]} dashed={none} />
            <Junction x={150} y={150} />
            <Source x={40} y={95} rot={90} label="Regulador" value="3.3 V" />
            <Inductor x={95} y={40} label="Inductancia de pista" value={formatSI(l, "H")} />
            <Capacitor x={150} y={95} rot={90} label="Desacople" value={none ? "Sin capacitor" : formatSI(c, "F")} dim={none} />
            <Source x={250} y={95} rot={90} kind="current" label="Chip" value={formatSI(amp, "A")} />
            <Label x={200} y={32} color={trace.voltage} weight={500}>
              VDD
            </Label>
          </Schematic>
          <Plot
            height={220}
            x={{ min: 0, max: 300, label: "Tiempo (ns)" }}
            y={{ min: 2, max: 4.4, label: "Tensión en el pin (V)" }}
            series={[
              { points, label: "Tensión en el pin", color: trace.voltage },
              // the ±5% band as series, not labelled reference lines: a label would sit on the trace near 3.3 V
              { fn: () => V0 * 0.95, label: "Límite ±5 %", color: trace.ref, dashed: true, width: 1.25 },
              { fn: () => V0 * 1.05, color: trace.ref, dashed: true, width: 1.25 },
            ]}
            lines={[{ x: T0 * 1e9, label: "Empieza el pico" }]}
            markers={[{ x: points.reduce((best, p) => (p[1] < best[1] ? p : best), points[0])[0], y: min, color: trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Desacople" value={cap} onChange={setCap} min={NONE} max={10e-6} log format={(v) => (v < NONE * 1.1 ? "Sin capacitor" : formatSI(v, "F"))} />
        <SliderField label="Inductancia de pista" value={l} onChange={setL} min={1e-9} max={30e-9} log unit="H" />
        <SliderField label="Pulso de corriente" value={amp} onChange={setAmp} min={0.01} max={0.3} step={0.01} unit="A" color={trace.current} />
      </LabControls>
      <LabReadouts>
        <Readout label="Tensión mínima" value={formatSI(min, "V")} color={trace.voltage} />
        <Readout label="Caída máxima" value={formatSI(drop, "V")} sub={`${percent(share, 1)} de 3.3 V`} />
        <Readout label="Carga del pico Q" value={formatSI(charge, "C")} sub={<Tex>{String.raw`${tex.si(amp, "A")} \times 42\,\mathrm{ns}`}</Tex>} />
        <Readout label={<>Estimación <Tex>{"Q/C"}</Tex></>} value={none ? "Sin capacitor" : formatSI(charge / c, "V")} sub="Caída si solo aporta el capacitor" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
