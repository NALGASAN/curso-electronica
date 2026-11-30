import * as React from "react"
import { Battery, Diode, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Port, Readout, Resistor, Schematic, SliderField, SwitchField, Wire, fixed, formatSI, solveDiodeLoop, trace } from "@/lab"

/*
 * A 5.1 V, 0.5 W zener (BZX55C5V1 class) in breakdown: an exponential knee
 * that passes 5 mA at 5.1 V and gains a decade every 0.23 V, i.e. about 20 Ω
 * of dynamic resistance at 5 mA, 100 Ω at 1 mA. Low-voltage zeners really are
 * this soft.
 */
const VZ = 5.1
const SLOPE = 0.1
const IS_Z = 5e-3 * Math.exp(-VZ / SLOPE)
const P_MAX = 0.5

/** Series resistor + zener, with an optional load across the zener. Thevenin turns it into "a source behind a resistor feeds a diode". */
function regulate(vin: number, r: number, rl: number | null) {
  const vth = rl == null ? vin : (vin * rl) / (r + rl)
  const rth = rl == null ? r : (r * rl) / (r + rl)
  const { vd, id } = solveDiodeLoop(vth, rth, IS_Z, SLOPE)
  return { vout: vd, iz: id, il: rl == null ? 0 : vd / rl, ir: (vin - vd) / r, open: vth }
}

/** The shunt regulator everyone builds first: output follows the input up to 5.1 V, then holds — as long as the zener keeps some current. */
export function ZenerLab() {
  const [vin, setVin] = React.useState(9)
  const [r, setR] = React.useState(330)
  const [loaded, setLoaded] = React.useState(false)
  const [rl, setRl] = React.useState(1000)
  const load = loaded ? rl : null

  const { vout, iz, il, ir, open } = regulate(vin, r, load)
  const pz = vout * iz
  const hot = pz > P_MAX
  const regulating = iz >= 1e-3

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (hot) {
    tone = "bad"
    note = `El Zener disipa ${formatSI(pz, "W")}, más que sus 0.5 W nominales: se quema. La resistencia en serie es demasiado chica: subila.`
  } else if (regulating) {
    tone = "good"
    note = `El Zener entró en ruptura y sostiene la salida en ${fixed(vout, 2)} V; los ${fixed(vin - vout, 2)} V que sobran quedan en la resistencia en serie. La resistencia entrega ${formatSI(ir, "A")}${loaded ? `: la carga toma ${formatSI(il, "A")} y los ${formatSI(iz, "A")} restantes pasan por el Zener.` : ", y toda pasa por el Zener."}`
  } else if (loaded && vin > VZ && open < VZ + 0.2) {
    tone = "warn"
    note = `La carga pide demasiada corriente: el divisor entre la resistencia en serie y la carga deja solo ${fixed(open, 2)} V, el Zener no recibe suficiente corriente (apenas ${formatSI(iz, "A")}), no regula y la salida cae a ${fixed(vout, 2)} V. Bajá la resistencia en serie o aliviá la carga.`
  } else if (vin > VZ) {
    tone = "warn"
    note = `Por el Zener pasan solo ${formatSI(iz, "A")}: todavía está en el codo de la curva de ruptura y la salida (${fixed(vout, 2)} V) se mueve con la entrada. Normalmente conviene mantenerlo por encima de 1 mA.`
  } else {
    note = `La entrada no llega a 5.1 V: el Zener no entró en ruptura, casi no conduce, y la salida ${loaded ? "la fija el divisor entre la resistencia en serie y la carga" : "sigue a la entrada"}.`
  }

  return (
    <Lab
      title="Simulador de diodo Zener"
      hint="Subí la entrada desde 0 y mirá cómo la salida queda “sujeta” cerca de 5.1 V. Después conectá la carga y probá bajar su resistencia."
      onReset={() => {
        setVin(9)
        setR(330)
        setLoaded(false)
        setRl(1000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Battery (40,110) vertical: + (40,80), − (40,140).
           * Resistor R (120,50): terminals (90,50) / (150,50).
           * Output node (200,50). Zener (200,110) pointing up: cathode (200,80), anode (200,140).
           * Load (270,110) vertical: terminals (270,80) / (270,140). Return wire along y = 170.
           */}
          <Schematic width={320} height={190} label="Fuente de entrada con resistencia en serie hacia el Zener; la carga va en paralelo con el Zener">
            <Wire points={[[40, 80], [40, 50], [90, 50]]} current={ir} scale={0.03} />
            <Wire points={[[150, 50], [200, 50]]} current={ir} scale={0.03} />
            <Wire points={[[200, 50], [200, 80]]} current={iz} scale={0.03} />
            <Wire points={[[200, 140], [200, 170]]} current={iz} scale={0.03} />
            <Wire points={[[200, 170], [40, 170], [40, 140]]} current={ir} scale={0.03} />
            {loaded ? (
              <>
                <Wire points={[[200, 50], [270, 50], [270, 80]]} current={il} scale={0.03} />
                <Wire points={[[270, 140], [270, 170], [200, 170]]} current={il} scale={0.03} />
                <Resistor x={270} y={110} rot={90} label="Carga" value={formatSI(rl, "Ω")} labelSide="left" />
              </>
            ) : (
              <>
                <Wire points={[[200, 50], [270, 50]]} />
                <Port x={270} y={50} />
              </>
            )}
            <Junction x={200} y={50} />
            <Junction x={200} y={170} />
            <Battery x={40} y={110} rot={90} label="Entrada" value={`${fixed(vin, 1)} V`} />
            <Resistor x={120} y={50} label="R" value={formatSI(r, "Ω")} />
            <Diode x={200} y={110} rot={270} variant="zener" label="Zener" value="5.1 V" labelSide="left" color={hot ? trace.power : undefined} />
            <Label x={236} y={36} color={trace.voltage}>
              Salida {fixed(vout, 2)} V
            </Label>
          </Schematic>
          <Plot
            height={220}
            ariaLabel="Tensión de salida según la de entrada"
            x={{ min: 0, max: 15, label: "Tensión de entrada (V)" }}
            y={{ min: 0, max: 8, label: "Tensión de salida (V)" }}
            series={[
              { fn: (x) => regulate(x, r, load).vout, label: "Tensión de salida", color: trace.voltage },
              { fn: (x) => (load == null ? x : (x * load) / (r + load)), label: "Cuánto sería sin el Zener", color: trace.ref, dashed: true },
            ]}
            markers={[{ x: vin, y: vout, label: `${fixed(vout, 2)} V`, color: trace.voltage }]}
            lines={[{ y: VZ, label: "5.1 V" }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="Tensión de entrada" value={vin} onChange={setVin} min={0} max={15} step={0.1} format={(x) => `${fixed(x, 1)} V`} color={trace.voltage} />
        <SliderField label="Resistencia en serie R" value={r} onChange={setR} min={47} max={4700} log snap="E12" unit="Ω" />
        <SwitchField label="Conectar carga" checked={loaded} onChange={setLoaded} hint="en paralelo con el Zener" />
        <SliderField label="Resistencia de carga" value={rl} onChange={setRl} min={100} max={10000} log snap="E12" unit="Ω" disabled={!loaded} />
      </LabControls>
      <LabReadouts>
        <Readout label="Tensión de salida" value={`${fixed(vout, 2)} V`} color={trace.voltage} />
        <Readout label="Corriente del Zener" value={formatSI(iz, "A")} color={trace.current} />
        <Readout label="Potencia en el Zener" value={formatSI(pz, "W")} color={trace.power} sub="nominal 0.5 W" />
        <Readout label="Corriente de carga" value={loaded ? formatSI(il, "A") : "Sin carga"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
