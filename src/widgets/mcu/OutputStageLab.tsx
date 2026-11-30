import * as React from "react"
import {
  ControlField,
  Ground,
  Junction,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  Mosfet,
  Port,
  Rail,
  Readout,
  Resistor,
  Schematic,
  Segmented,
  SwitchField,
  Wire,
  formatSI,
  trace,
} from "@/lab"

const VDD = 3.3
const R_PULL = 4700

/**
 * The two transistors behind an output pin. Push-pull drives both ways;
 * open-drain can only pull low, so a "1" needs an external pull-up — without
 * one the pin is left floating.
 */
export function OutputStageLab() {
  const [kind, setKind] = React.useState<"pp" | "od">("pp")
  const [out, setOut] = React.useState<"1" | "0">("1")
  const [pullup, setPullup] = React.useState(false)

  const pOn = kind === "pp" && out === "1"
  const nOn = out === "0"
  const pin: "high" | "low" | "float" = nOn ? "low" : pOn || pullup ? "high" : "float"
  // the only current in this picture: pull-up → pin → lower transistor → ground
  const i = nOn && pullup ? VDD / R_PULL : 0
  const pinText = pin === "high" ? "3.3 V" : pin === "low" ? "0 V" : "al aire"
  const upper = kind === "od" ? "sin uso" : pOn ? "conduce" : "apagado"
  const lower = nOn ? "conduce" : "apagado"

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: string
  if (kind === "pp") {
    note =
      out === "1"
        ? `Push-pull en 1: conduce el transistor de arriba, el pin queda a 3.3 V y puede entregar corriente hacia afuera. ${pullup ? "La pull-up externa no tiene efecto en este caso." : ""}`
        : `Push-pull en 0: conduce el transistor de abajo, el pin queda a masa y puede absorber la corriente que entra. ${pullup ? `Por la pull-up circulan inútilmente ${formatSI(i, "A")}.` : ""}`
  } else if (out === "0") {
    note = `Drenador abierto en 0: conduce el transistor de abajo y el pin queda a masa. ${pullup ? `Por la pull-up circulan ${formatSI(i, "A")}.` : ""}`
  } else if (pullup) {
    tone = "good"
    note = "Drenador abierto en 1: el transistor de abajo no conduce, el chip “suelta” y la pull-up externa lleva el pin a 3.3 V."
  } else {
    tone = "warn"
    note = "Drenador abierto en 1 sin pull-up: ningún transistor conduce, el pin queda en alta impedancia y nadie fija su nivel. Una salida de drenador abierto siempre necesita pull-up."
  }

  /*
   * Layout (300 × 200). Chip boundary: dashed box x 16–150, y 6–194.
   *   control box x 24–44, y 66–146 → gates at (56, 76) and (56, 136)
   *   P-MOSFET (86, 76) flipped: source (100, 46) on the rail, drain (100, 106)
   *   N-MOSFET (86, 136): drain (100, 106), source (100, 166) on ground
   *   output node (100, 106) → pad (150, 106) → (200, 106) → port (250, 106)
   *   external pull-up (200, 76) vertical: A (200, 46) on its rail, B (200, 106)
   */
  return (
    <Lab
      title="Salida push-pull y de drenador abierto"
      hint="Cambiá el tipo de salida, hacé que el programa escriba 1 o 0, y mirá qué transistor conduce y qué nivel tiene el pin."
      onReset={() => {
        setKind("pp")
        setOut("1")
        setPullup(false)
      }}
    >
      <LabStage>
        <Schematic width={300} height={200} label="Transistores de arriba y de abajo de un pin de salida, con la pull-up externa">
          <rect x={16} y={6} width={134} height={188} rx={6} stroke="var(--input)" strokeDasharray="4 4" />
          <Label x={24} y={21} anchor="start" muted>
            Chip
          </Label>
          <rect x={24} y={66} width={20} height={80} rx={3} />
          <Label x={34} y={162} muted>
            Control
          </Label>
          <Wire points={[[44, 76], [56, 76]]} />
          <Wire points={[[44, 136], [56, 136]]} />
          <Rail x={100} y={46} label="3.3 V" />
          <Mosfet type="p" flip x={86} y={76} dim={!pOn} />
          <Mosfet type="n" x={86} y={136} dim={!nOn} />
          {/* names beside the transistors (kept out of the parts so they do not fade with them) */}
          <Label x={114} y={73} anchor="start">
            Arriba
          </Label>
          <Label x={114} y={88} anchor="start" muted>
            {upper}
          </Label>
          <Label x={114} y={133} anchor="start">
            Abajo
          </Label>
          <Label x={114} y={148} anchor="start" muted>
            {lower}
          </Label>
          <Ground x={100} y={166} />
          <Wire points={[[100, 106], [250, 106]]} />
          <Junction x={100} y={106} />
          <rect x={146} y={102} width={8} height={8} fill="var(--background)" />
          {pullup && (
            <>
              <Rail x={200} y={46} label="3.3 V" />
              <Resistor x={200} y={76} rot={90} label="Pull-up" value={formatSI(R_PULL, "Ω")} />
              <Junction x={200} y={106} />
              <Wire points={[[200, 46], [200, 106], [100, 106], [100, 166]]} current={i} scale={0.0007} color="none" />
            </>
          )}
          <Port x={250} y={106} label="Pin" />
          <Label x={200} y={130} color={pin === "float" ? undefined : trace.voltage} muted={pin === "float"}>
            {pinText}
          </Label>
        </Schematic>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="Tipo de salida">
          <Segmented
            aria-label="Tipo de salida"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "pp", label: "Push-pull" },
              { value: "od", label: "Drenador abierto" },
            ]}
          />
        </ControlField>
        <ControlField label="El programa escribe en el pin">
          <Segmented
            aria-label="El programa escribe en el pin"
            value={out}
            onValueChange={setOut}
            options={[
              { value: "1", label: "1" },
              { value: "0", label: "0" },
            ]}
          />
        </ControlField>
        <SwitchField label="Pull-up externa" checked={pullup} onChange={setPullup} />
      </LabControls>
      <LabReadouts>
        <Readout label="Transistor de arriba" value={upper} />
        <Readout label="Transistor de abajo" value={lower} />
        <Readout label="Pin" value={pin === "high" ? "3.3 V (alto)" : pin === "low" ? "0 V (bajo)" : "Alta impedancia (al aire)"} color={trace.voltage} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
