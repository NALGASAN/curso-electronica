import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Arrow, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Led, OpAmp, Plot, Port, Rail, Readout, Resistor, Schematic, SliderField, Wire, fixed, formatSI, sig, trace } from "@/lab"

const VCC = 3.3
/** Fixed resistor on top of the divider. */
const R_TOP = 10_000
/**
 * Photoresistor as a power law, R = R10 · (E / 10 lx)^−γ: 15 kΩ at 10 lx, γ = 0.6.
 * Roughly a GL5528-class part; real ones vary a lot from piece to piece.
 */
const R_AT_10LX = 15_000
const GAMMA = 0.6
const ldr = (lux: number) => R_AT_10LX * (lux / 10) ** -GAMMA
const divider = (lux: number) => (VCC * ldr(lux)) / (ldr(lux) + R_TOP)

const LUX_MIN = 0.1
const LUX_MAX = 100_000
const LIGHT = catVar("amber")

function scene(lux: number) {
  if (lux < 1) return "Luz de luna"
  if (lux < 50) return "Atardecer o alumbrado"
  if (lux < 1000) return "Luz de interior"
  if (lux < 20_000) return "Exterior nublado"
  return "Sol pleno"
}

/**
 * Photoresistor + divider + comparator: a dusk switch. Light sets the divider
 * voltage; when it climbs above the threshold the comparator turns the lamp on.
 */
export function LdrLab() {
  const [lux, setLux] = React.useState(200)
  const [vth, setVth] = React.useState(1.65)

  const r = ldr(lux)
  const v = divider(lux)
  const iDivider = VCC / (r + R_TOP)
  const lampOn = v > vth
  // the illuminance at which the divider output equals the threshold
  const rSwitch = (R_TOP * vth) / (VCC - vth)
  const luxSwitch = 10 * (rSwitch / R_AT_10LX) ** (-1 / GAMMA)
  const margin = Math.abs(v - vth)
  const twitchy = margin < 0.05

  const tone = twitchy ? "warn" : lampOn ? "good" : "neutral"
  const note = twitchy
    ? `La salida está a solo ${fixed(margin * 1000, 0)} mV del umbral: un poco de ruido o la sombra de una nube y la lámpara parpadea. Un circuito real le agrega histéresis al comparador.`
    : lampOn
      ? `${scene(lux)} (${sig(lux)} lx): la LDR sube a ${formatSI(r, "Ω")}, la salida del divisor, ${fixed(v, 2)} V, supera el umbral, el comparador pasa a alto y se prende la lámpara.`
      : `${scene(lux)} (${sig(lux)} lx): la LDR vale solo ${formatSI(r, "Ω")}, la salida del divisor, ${fixed(v, 2)} V, está bajo el umbral y la lámpara sigue apagada. Se prende recién por debajo de unos ${sig(luxSwitch, 2)} lx.`

  return (
    <Lab
      title="Se hace de noche, se prende la luz"
      hint="Llevá la luz hacia lo oscuro y mirá cuándo la salida del divisor cruza el umbral y se prende la lámpara. La LDR se calcula con una ley de potencia aproximada (15 kΩ a 10 lx, γ = 0.6); las piezas reales varían mucho."
      onReset={() => {
        setLux(200)
        setVth(1.65)
      }}
    >
      <LabStage>
        <div className="grid gap-4">
          {/*
            Layout (340 × 216).
            Divider on x = 80: rail (80, 40) · R centre (80, 70), terminals (80, 40) / (80, 100)
              · node (80, 110) · LDR centre (80, 150), terminals (80, 120) / (80, 180) · ground (80, 180).
            Comparator centre (200, 124): + input (160, 110), − input (160, 138), output (244, 124).
            Threshold: (160, 138) → (140, 138) → port (140, 166), label below it.
            Output: (244, 124) → 330 Ω centre (280, 124), terminals (250, 124) / (310, 124)
              → LED centre (310, 160), terminals (310, 130) / (310, 190) → ground (310, 190).
          */}
          <Schematic width={340} height={216} label="Divisor con LDR a la entrada no inversora de un comparador, cuya salida enciende un LED">
            <Rail x={80} y={40} label="3.3 V" />
            <Resistor x={80} y={70} rot={90} label="R" value="10 kΩ" labelSide="left" />
            <Wire points={[[80, 100], [80, 120]]} current={iDivider} scale={0.0004} />
            <Wire points={[[80, 110], [160, 110]]} />
            <Junction x={80} y={110} />
            <Label x={120} y={102} color={trace.voltage}>
              {fixed(v, 2)} V
            </Label>
            <Resistor x={80} y={150} rot={90} label="LDR" value={formatSI(r, "Ω")} labelSide="left" color={LIGHT} />
            <Arrow from={[112, 132]} to={[98, 146]} color={LIGHT} />
            <Arrow from={[112, 148]} to={[98, 162]} color={LIGHT} />
            <Ground x={80} y={180} />

            <OpAmp x={200} y={124} plusOnTop label="Comparador" />
            <Wire points={[[160, 138], [140, 138], [140, 166]]} />
            <Port x={140} y={166} side="bottom" label={`Umbral ${fixed(vth, 2)} V`} color={trace.good} />

            <Wire points={[[244, 124], [250, 124]]} current={lampOn ? 0.004 : 0} scale={0.005} />
            <Resistor x={280} y={124} value="330 Ω" />
            <Wire points={[[310, 124], [310, 130]]} current={lampOn ? 0.004 : 0} scale={0.005} />
            <Led x={310} y={160} rot={90} color="amber" brightness={lampOn ? 1 : 0} label="Lámpara" labelSide="left" />
            <Ground x={310} y={190} />
          </Schematic>
          <Plot
            height={200}
            x={{ min: LUX_MIN, max: LUX_MAX, log: true, label: "Luz (lx)" }}
            y={{ min: 0, max: VCC, ticks: [0, 1, 2, 3], label: "Salida del divisor (V)" }}
            series={[{ fn: divider, label: "Salida del divisor: más oscuro, más alta", color: trace.voltage }]}
            lines={[
              { y: vth, label: "Umbral", color: trace.good },
              { x: luxSwitch, label: "Encendido" },
            ]}
            markers={[{ x: lux, y: v, label: `${fixed(v, 2)} V`, color: trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="Luz" value={lux} onChange={setLux} min={LUX_MIN} max={LUX_MAX} log format={(e) => `${sig(e)} lx`} color={LIGHT} />
        <SliderField label="Umbral del comparador" value={vth} onChange={setVth} min={0.3} max={3} step={0.05} format={(x) => `${fixed(x, 2)} V`} color={trace.good} />
      </LabControls>
      <LabReadouts>
        <Readout label="LDR" value={formatSI(r, "Ω")} color={LIGHT} />
        <Readout label="Salida del divisor" value={`${fixed(v, 2)} V`} color={trace.voltage} />
        <Readout label="Se prende con" value={`Unos ${sig(luxSwitch, 2)} lx`} sub="Por debajo se prende" />
        <Readout label="Lámpara" value={lampOn ? "Prendida" : "Apagada"} sub={lampOn ? "Comparador en alto" : "Comparador en bajo"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
