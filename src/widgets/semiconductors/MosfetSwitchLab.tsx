import * as React from "react"
import { ControlField, Ground, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Lamp, Mosfet, Plot, Port, Rail, Readout, Schematic, Segmented, SliderField, Wire, clamp, fixed, formatSI, sig, trace } from "@/lab"

type Kind = "logic" | "standard"

/*
 * Simplified MOSFET: the textbook square-law channel (transconductance K,
 * threshold Vth) in series with a fixed resistance for the silicon and the
 * package. Fully on, Rds = rs + 1 / (K·(Vgs − Vth)):
 *   logic-level  33 mΩ at 3.3 V, 26 mΩ at 4.5 V, 19 mΩ at 10 V  (AO3400 / IRLZ44N territory)
 *   standard     off at 3 V,      37 mΩ at 4.5 V, 20 mΩ at 10 V  (IRFZ44N territory)
 * Close to real parts, but not any one part's datasheet.
 */
const FETS: Record<Kind, { name: string; vth: number; k: number; rs: number }> = {
  logic: { name: "Nivel lógico", vth: 1.5, k: 30, rs: 0.015 },
  standard: { name: "Estándar", vth: 3, k: 30, rs: 0.015 },
}

const VDD = 12

type State = "off" | "half" | "on"

/** N-MOS low-side switch with a resistive load to VDD. "half" = the channel is pinched off and limits the current itself. */
function operate(vgs: number, fet: { vth: number; k: number; rs: number }, rl: number): { id: number; vds: number; state: State } {
  const vov = vgs - fet.vth
  if (vov <= 0) return { id: 0, vds: VDD, state: "off" }
  const rTot = rl + fet.rs
  const idSat = (fet.k / 2) * vov * vov
  // saturation: even carrying idSat, the channel still has more than Vov across it
  if (VDD - idSat * rTot >= vov) return { id: idSat, vds: VDD - idSat * rl, state: "half" }
  // triode: find the channel voltage where channel current equals what the load passes (monotonic, so bisect)
  let lo = 0
  let hi = Math.min(vov, VDD)
  for (let n = 0; n < 50; n++) {
    const mid = (lo + hi) / 2
    if (fet.k * (vov * mid - (mid * mid) / 2) < (VDD - mid) / rTot) lo = mid
    else hi = mid
  }
  const id = (VDD - (lo + hi) / 2) / rTot
  return { id, vds: VDD - id * rl, state: "on" }
}

/** A gate voltage, two kinds of N-MOSFET and a 12 V load: how "on" is the switch, and where does the heat go. */
export function MosfetSwitchLab() {
  const [vgs, setVgs] = React.useState(3.3)
  const [iLoad, setILoad] = React.useState(2)
  const [kind, setKind] = React.useState<Kind>("logic")
  const fet = FETS[kind]
  const other = FETS[kind === "logic" ? "standard" : "logic"]
  const rl = VDD / iLoad

  const { id, vds, state } = operate(vgs, fet, rl)
  const rds = id > 0 ? vds / id : Infinity
  const p = vds * id
  const brightness = (id / iLoad) ** 2
  /** Effective drain–source resistance, for the plot. Infinity while off. */
  const rdsAt = (v: number, f: typeof fet) => {
    const o = operate(v, f, rl)
    return o.id > 0 ? o.vds / o.id : Infinity
  }

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (state === "off") {
    note = `Apagado: Vgs no supera la tensión umbral (${fixed(fet.vth, 1)} V), no se forma el canal, D–S no conduce y la carga no tiene corriente.`
  } else if (state === "half") {
    tone = p >= 1 ? "bad" : "warn"
    note = `A medias: el MOSFET solo deja pasar ${formatSI(id, "A")} y la carga necesita ${formatSI(iLoad, "A")}. De los 12 V, ${fixed(vds, 1)} V quedan sobre el MOSFET, que disipa ${formatSI(p, "W")}${p >= 1 ? "; un MOSFET SMD chico se quema en segundos" : ""}. ${kind === "standard" && vgs <= 3.5 ? "Un pin de 3.3 V de microcontrolador no alcanza para un MOSFET estándar: hace falta uno de nivel lógico." : "La tensión de compuerta tiene que ser un poco mayor."}`
  } else if (p >= 1) {
    tone = "warn"
    note = `Conduce, pero Rds(on) todavía es de ${formatSI(rds, "Ω")}: con ${formatSI(id, "A")} disipa ${formatSI(p, "W")} y necesita disipador. Subí un poco la tensión de compuerta o usá un MOSFET con menor Rds(on).`
  } else {
    tone = "good"
    note = `Conduce por completo: Rds(on) es de solo ${formatSI(rds, "Ω")}, mucho menos que los ${formatSI(rl, "Ω")} de la carga. En el MOSFET caen apenas ${formatSI(vds, "V")}, disipa ${formatSI(p, "W")} y la compuerta no necesita corriente continua.`
  }

  return (
    <Lab
      title="Simulador de MOSFET como llave"
      hint="Dejá la compuerta en 3.3 V y compará los dos tipos; después subila de a poco desde 0 y mirá cómo la resistencia D–S baja de infinito a miliohms."
      onReset={() => {
        setVgs(3.3)
        setILoad(2)
        setKind("logic")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Port (50,130) → gate (110,130). N-MOS (140,130): drain (154,100), source (154,160).
           * Lamp (154,70) vertical: terminals (154,40) / (154,100). Rail at (154,30), ground at (154,172).
           */}
          <Schematic width={260} height={196} label="N-MOS entre una carga de 12 V y masa, como llave del lado bajo">
            <Wire points={[[50, 130], [110, 130]]} />
            <Wire points={[[154, 30], [154, 40]]} current={id} scale={2} />
            <Wire points={[[154, 160], [154, 172]]} current={id} scale={2} />
            <Rail x={154} y={30} label="12 V" />
            <Lamp x={154} y={70} rot={90} brightness={brightness} label="Carga" />
            <Mosfet x={140} y={130} label="N-MOS" value={`Vds ${vds >= 1 ? `${fixed(vds, 1)} V` : formatSI(vds, "V")}`} color={p >= 1 ? trace.power : undefined} />
            <Ground x={154} y={172} />
            <Port x={50} y={130} label={`${fixed(vgs, 1)} V`} side="bottom" color={trace.voltage} />
            <Label x={50} y={117} muted>
              Compuerta
            </Label>
          </Schematic>
          <div className="min-w-0">
            <Plot
              height={230}
              ariaLabel="Resistencia equivalente entre drenador y fuente según la tensión de compuerta"
              x={{ min: 0, max: 10, label: "Tensión compuerta-fuente Vgs (V)" }}
              y={{ min: 0.01, max: 1000, log: true, format: (v) => (!Number.isFinite(v) ? "∞" : v >= 1000 ? `${sig(v / 1000, 3)}k` : sig(v, 3)), label: "Resistencia D–S (Ω)" }}
              series={[
                { fn: (v) => rdsAt(v, fet), label: `${fet.name} (Vth ${fixed(fet.vth, 1)} V)`, color: trace.second },
                { fn: (v) => rdsAt(v, other), label: `${other.name}, para comparar`, color: trace.ref, dashed: true },
              ]}
              markers={[{ x: vgs, y: clamp(rds, 0.01, 1000), label: state === "off" ? "Apagado" : formatSI(rds, "Ω"), color: trace.second }]}
              lines={[{ y: rl, label: `Carga ${formatSI(rl, "Ω")}` }]}
            />
            <p className="mt-1 text-caption text-muted-foreground">El eje vertical es logarítmico: cada división es 10 veces. Donde la curva cruza la línea de la carga, el MOSFET disipa más.</p>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Tensión de compuerta Vgs" value={vgs} onChange={setVgs} min={0} max={10} step={0.1} format={(v) => `${fixed(v, 1)} V`} color={trace.voltage} />
        <SliderField label="Corriente de carga (a pleno)" value={iLoad} onChange={setILoad} min={0.5} max={5} step={0.1} format={(v) => `${fixed(v, 1)} A`} color={trace.current} />
        <ControlField label="Tipo de MOSFET">
          <Segmented
            aria-label="Tipo de MOSFET"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "logic", label: "Nivel lógico" },
              { value: "standard", label: "Estándar" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Estado" value={state === "off" ? "Apagado" : state === "half" ? "A medias" : "Conduce"} />
        <Readout label="Resistencia D–S" value={formatSI(rds, "Ω")} color={trace.second} sub={state === "on" ? "es la Rds(on)" : state === "half" ? "mucho mayor que Rds(on)" : undefined} />
        <Readout label="Corriente de drenador Id" value={formatSI(id, "A")} color={trace.current} />
        <Readout label="Potencia en el MOSFET" value={formatSI(p, "W")} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
