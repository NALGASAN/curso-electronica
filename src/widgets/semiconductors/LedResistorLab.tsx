import * as React from "react"
import { Battery, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Led, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Wire, fixed, formatSI, percent, solveDiodeLoop, trace } from "@/lab"

type Hue = "red" | "green" | "blue" | "white"

/*
 * Each LED is a Shockley junction plus a little series resistance, pinned so
 * that it drops `vf` at 10 mA. Red then reads 1.76 V at 1 mA and 2.08 V at
 * 20 mA; blue / white 2.75 V and 3.15 V — the spread real parts show.
 */
const LEDS: Record<Hue, { name: string; vf: number; nVt: number; rs: number }> = {
  red: { name: "Rojo", vf: 2.0, nVt: 0.05, rs: 5 },
  green: { name: "Verde", vf: 2.2, nVt: 0.05, rs: 6 },
  blue: { name: "Azul", vf: 3.0, nVt: 0.07, rs: 10 },
  white: { name: "Blanco", vf: 3.0, nVt: 0.07, rs: 10 },
}

/** Vf in the table above is quoted at this current; it is also the current the suggested resistor aims for. */
const I_NOM = 0.01
/** Rated continuous current of an ordinary indicator LED. */
const I_MAX = 0.02

function ledLoop(vs: number, r: number, led: { vf: number; nVt: number; rs: number }) {
  const is = I_NOM / (Math.exp((led.vf - I_NOM * led.rs) / led.nVt) - 1)
  const { vd, id } = solveDiodeLoop(vs, r + led.rs, is, led.nVt)
  return { i: id, v: vd + id * led.rs }
}

const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2]

/** The smallest E12 value that is not below `v` (v > 0): rounding a current-limiting resistor up is the safe direction. */
function ceilE12(v: number): number {
  const decade = 10 ** Math.floor(Math.log10(v))
  for (const d of [decade, decade * 10]) {
    for (const b of E12) {
      const c = Number((b * d).toPrecision(3))
      if (c >= v * 0.999) return c
    }
  }
  return v
}

/** Supply + resistor + LED: pick the colour, set the resistor, see the current, the glow and what the resistor burns. */
export function LedResistorLab() {
  const [vs, setVs] = React.useState(5)
  const [r, setR] = React.useState(330)
  const [hue, setHue] = React.useState<Hue>("red")
  const led = LEDS[hue]

  const { i, v } = ledLoop(vs, r, led)
  const pr = i * i * r
  const headroom = vs - led.vf
  const suggested = headroom > 0 ? ceilE12(headroom / I_NOM) : null
  const over = i > I_MAX

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (over) {
    tone = "bad"
    note =
      i > 0.1
        ? `Corriente de ${formatSI(i, "A")}: ${fixed(i / I_MAX, 0)} veces el límite de 20 mA. El LED se quema al instante. Poné una resistencia más grande.`
        : i > 0.03
          ? `Corriente de ${formatSI(i, "A")}, muy por encima del límite de 20 mA. El LED se sobrecalienta, pierde brillo rápido y en poco tiempo se quema. Poné una resistencia más grande.`
          : `Corriente de ${formatSI(i, "A")}, por encima de los 20 mA nominales. No se quema enseguida, pero calienta más y dura menos. Subí la resistencia un valor.`
  } else if (i < 1e-4 && headroom <= 0) {
    tone = "warn"
    note = `La fuente es de solo ${fixed(vs, 1)} V, menos que la tensión de encendido de este LED (unos ${fixed(led.vf, 1)} V): la corriente es casi 0 y no prende. Ninguna resistencia lo soluciona.`
  } else if (i < 1e-3) {
    tone = "warn"
    note = `Corriente de apenas ${formatSI(i, "A")}: el LED brilla muy poco y con algo de luz ambiente casi no se nota. Poné una resistencia más chica.`
  } else if (i < 5e-3) {
    note = `Corriente de ${formatSI(i, "A")}: no es mucho brillo, pero alcanza para un indicador y ahorra energía.`
  } else {
    tone = "good"
    note = `Corriente de ${formatSI(i, "A")}, entre 5 y 20 mA: buen brillo. El LED toma ${fixed(v, 2)} V y la resistencia, los ${fixed(vs - v, 2)} V restantes.`
  }
  if (!over && i >= 1e-4 && headroom < 0.8) {
    if (tone === "good") tone = "neutral"
    note += "La fuente está demasiado cerca de la tensión de encendido del LED: una pequeña diferencia en Vf cambia mucho la corriente, y es difícil lograr un brillo parejo."
  }
  if (pr > 0.25) note += `La resistencia disipa ${formatSI(pr, "W")}: hasta una común de 1/4 W se quema.`
  else if (pr > 0.1 && !over) note += `La resistencia disipa ${formatSI(pr, "W")}: una SMD 0603 (0.1 W) no aguanta, hace falta un encapsulado más grande.`

  return (
    <Lab
      title="Simulador de resistencia para LED"
      hint="Cambiá la tensión y el color del LED, y ajustá la resistencia: la corriente tiene que quedar por debajo de 20 mA. Probá llevar la resistencia al mínimo."
      onReset={() => {
        setVs(5)
        setR(330)
        setHue("red")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Battery (40,100) vertical: + (40,70), − (40,130).
           * Resistor (125,40): terminals (95,40) / (155,40).
           * LED (210,100) vertical: anode (210,70), cathode (210,130); its glow reaches 26 px out.
           */}
          <Schematic width={260} height={190} label="Lazo con fuente, resistencia limitadora y un LED">
            <Wire points={[[40, 70], [40, 40], [95, 40]]} current={i} scale={0.02} />
            <Wire points={[[155, 40], [210, 40], [210, 70]]} current={i} scale={0.02} />
            <Wire points={[[210, 130], [210, 160], [40, 160], [40, 130]]} current={i} scale={0.02} />
            <Battery x={40} y={100} rot={90} label="Fuente" value={`${fixed(vs, 1)} V`} />
            <Resistor x={125} y={40} label={`R = ${formatSI(r, "Ω")}`} />
            <Led x={210} y={100} rot={90} color={hue} brightness={i / I_MAX} label="LED" value={`${fixed(v, 2)} V`} labelSide="left" />
            <Label x={125} y={180} color={over ? trace.power : trace.current}>
              I = {formatSI(i, "A")}
            </Label>
          </Schematic>
          <Plot
            height={220}
            ariaLabel="Corriente del LED según la resistencia limitadora"
            x={{ min: 10, max: 10000, log: true, label: "Resistencia limitadora (Ω)" }}
            y={{ min: 0, max: 40, label: "Corriente del LED (mA)" }}
            series={[{ fn: (rx) => ledLoop(vs, rx, led).i * 1000, label: `Corriente de un LED ${led.name} con ${fixed(vs, 1)} V`, color: trace.current }]}
            // off-scale currents stay pinned to the top edge; the label still says the real value
            markers={[{ x: r, y: Math.min(i * 1000, 40), label: formatSI(i, "A"), color: over ? trace.power : trace.current }]}
            lines={[{ y: I_MAX * 1000, label: "Límite 20 mA", color: trace.power }, ...(suggested != null ? [{ x: suggested, label: `Recomendado ${formatSI(suggested, "Ω")}`, color: trace.good }] : [])]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Tensión de la fuente" value={vs} onChange={setVs} min={1.5} max={12} step={0.1} format={(x) => `${fixed(x, 1)} V`} color={trace.voltage} />
        <SliderField label="Resistencia limitadora R" value={r} onChange={setR} min={10} max={10000} log snap="E12" unit="Ω" />
        <ControlField label="Color del LED">
          <Segmented
            aria-label="Color del LED"
            value={hue}
            onValueChange={setHue}
            options={[
              { value: "red", label: "Rojo" },
              { value: "green", label: "Verde" },
              { value: "blue", label: "Azul" },
              { value: "white", label: "Blanco" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Corriente del LED" value={formatSI(i, "A")} color={over ? trace.power : trace.current} />
        <Readout label="Tensión en el LED" value={`${fixed(v, 2)} V`} color={trace.voltage} />
        <Readout label="Brillo" value={percent(Math.min(1, i / I_MAX))} sub="20 mA = 100 %" />
        <Readout label="Potencia en la resistencia" value={formatSI(pr, "W")} color={trace.power} />
        <Readout label="Valor recomendado" value={suggested != null ? formatSI(suggested, "Ω") : "—"} sub={suggested != null ? "Para 10 mA, redondeado hacia arriba" : "La tensión no alcanza para encenderlo"} color={trace.good} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
