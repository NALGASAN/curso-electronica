import * as React from "react"
import { Battery, ControlField, Diode, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Tex, Wire, diodeCurrent, fixed, formatSI, sig, solveDiodeLoop, tex, trace } from "@/lab"

type Kind = "si" | "schottky"

/*
 * Shockley parameters. Silicon follows the 1N4148 SPICE model (Is 2.5 nA,
 * n 1.75 → n·Vt 45 mV): 0.58 V at 1 mA, 0.68 V at 10 mA, 0.79 V at 100 mA.
 * The Schottky is a generic small rectifier: 0.21 / 0.28 / 0.34 V at the same
 * currents, and 200 times the leakage.
 */
const DIODES: Record<Kind, { name: string; variant: "diode" | "schottky"; is: number; nVt: number }> = {
  si: { name: "Diodo de silicio", variant: "diode", is: 2.5e-9, nVt: 0.045 },
  schottky: { name: "Schottky", variant: "schottky", is: 5e-7, nVt: 0.028 },
}

/*
 * The plot's x axis is stretched the way textbooks draw diode curves: the
 * reverse half spans 10 V, the forward half 1 V. Axis position u is −1…1.
 */
const fromAxis = (u: number) => (u < 0 ? u * 10 : u)
const toAxis = (v: number) => (v < 0 ? v / 10 : v)

/** A source (either polarity) behind a resistor feeds a diode: the I–V curve, the load line and where they meet. */
export function DiodeCurveLab() {
  const [vs, setVs] = React.useState(5)
  const [r, setR] = React.useState(330)
  const [kind, setKind] = React.useState<Kind>("si")
  const d = DIODES[kind]

  const { vd, id } = solveDiodeLoop(vs, r, d.is, d.nVt)
  const vr = vs - vd
  const pr = id * id * r
  const conducting = id > 2e-4
  const hotResistor = pr > 0.25

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: React.ReactNode
  if (vs === 0) {
    note = "La fuente está en 0 V: no circula corriente. A la derecha es directa; a la izquierda, inversa."
  } else if (vs < 0) {
    note =
      kind === "si"
        ? `Corte en inversa: los ${fixed(-vs, 1)} V de la fuente quedan todos sobre el diodo y solo fugan ${formatSI(-id, "A")}; el punto azul no se mueve. Un diodo de silicio como el 1N4148 recién entra en ruptura cerca de 100 V.`
        : `Corte en inversa, pero la fuga es de ${formatSI(-id, "A")}, doscientas veces la del silicio. El precio de la caída baja es más fuga y menos tensión inversa (el SS14 aguanta solo 40 V).`
  } else if (!conducting) {
    note = `El diodo tiene solo ${fixed(vd, 2)} V, todavía por debajo del umbral: la corriente es de apenas ${formatSI(id, "A")}; prácticamente no conduce.`
  } else {
    tone = "good"
    note = (
      <>
        Conduce en directa: en el diodo caen {fixed(vd, 2)} V y los {fixed(vr, 2)} V restantes quedan en la resistencia. La corriente la define la resistencia:
        <Tex>{String.raw`\frac{${fixed(vs, 1)}\,\mathrm{V} - ${fixed(vd, 2)}\,\mathrm{V}}{${tex.si(r, "Ω")}} = ${tex.si(id, "A")}`}</Tex>.
        {hotResistor && `Ojo: la resistencia disipa ${formatSI(pr, "W")}; una de 1/4 W común se quema.`}
      </>
    )
    if (hotResistor) tone = "warn"
  }

  return (
    <Lab
      title="Simulador de la curva del diodo"
      hint="Llevá la fuente de positivo a negativo y mirá cómo recorre la curva el punto (el punto de trabajo). Después cambiá a Schottky para comparar."
      onReset={() => {
        setVs(5)
        setR(330)
        setKind("si")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Battery (40,100) vertical: terminals (40,70) / (40,130); + on top when vs ≥ 0, flipped when negative.
           * Resistor (135,40): terminals (105,40) / (165,40).
           * Diode (230,100) vertical: anode (230,70), cathode (230,130).
           */}
          <Schematic width={280} height={190} label="Lazo con una fuente y una resistencia hacia el diodo">
            <Wire points={[[40, 70], [40, 40], [105, 40]]} current={id} scale={0.05} />
            <Wire points={[[165, 40], [230, 40], [230, 70]]} current={id} scale={0.05} />
            <Wire points={[[230, 130], [230, 160], [40, 160], [40, 130]]} current={id} scale={0.05} />
            <Battery x={40} y={100} rot={vs >= 0 ? 90 : 270} label={vs < 0 ? "Fuente (invertida)" : "Fuente"} value={`${fixed(Math.abs(vs), 1)} V`} />
            <Resistor x={135} y={40} label={`R = ${formatSI(r, "Ω")}`} />
            <Diode x={230} y={100} rot={90} variant={d.variant} label={d.name} value={`${fixed(vd, 2)} V`} labelSide="left" />
            <Label x={135} y={180} color={trace.current}>
              I = {formatSI(id, "A")}
            </Label>
          </Schematic>
          <div className="min-w-0">
            <Plot
              height={230}
              samples={400}
              ariaLabel="Curva tensión-corriente del diodo, recta de carga y punto de trabajo"
              x={{ min: -1, max: 1, ticks: [-1, -0.5, 0, 0.5, 1], format: (u) => sig(fromAxis(u), 2), label: "Tensión en el diodo (V)" }}
              y={{ min: -20, max: 100, ticks: [-20, 0, 20, 40, 60, 80, 100], format: (v) => sig(v, 3), label: "Corriente (mA)" }}
              series={[
                {
                  // stop a little above the frame: the exponential reaches astronomical values at 1 V
                  fn: (u) => {
                    const ma = diodeCurrent(fromAxis(u), d.is, d.nVt) * 1000
                    return ma > 200 ? Number.NaN : ma
                  },
                  label: `Curva tensión-corriente del ${d.name}`,
                  color: trace.current,
                },
                {
                  // drawn only on the side the source is on, where it meets the curve
                  fn: (u) => ((vs >= 0 ? u >= 0 : u <= 0) ? ((vs - fromAxis(u)) / r) * 1000 : Number.NaN),
                  label: "Recta de carga (fuente y resistencia)",
                  color: trace.ref,
                  dashed: true,
                },
              ]}
              markers={[{ x: toAxis(vd), y: id * 1000, label: `${fixed(vd, vs < 0 ? 1 : 2)} V, ${formatSI(id, "A")}`, color: trace.current }]}
              lines={[
                { x: -1, label: "Inversa" },
                { x: 0, label: "Directa" },
              ]}
            />
            <p className="mt-1 text-caption text-muted-foreground">Las escalas a cada lado son distintas: en inversa, 5 V por división; en directa, 0.5 V.</p>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Tensión de la fuente" value={vs} onChange={setVs} min={-10} max={10} step={0.1} format={(v) => `${fixed(v, 1)} V`} color={trace.voltage} />
        <SliderField label="Resistencia en serie R" value={r} onChange={setR} min={100} max={10000} log snap="E12" unit="Ω" />
        <ControlField label="Tipo de diodo">
          <Segmented
            aria-label="Tipo de diodo"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "si", label: "Diodo de silicio" },
              { value: "schottky", label: "Schottky" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Tensión en el diodo" value={`${fixed(vd, 2)} V`} color={trace.voltage} />
        <Readout label="Corriente" value={formatSI(id, "A")} color={trace.current} />
        <Readout label="Tensión en la resistencia" value={`${fixed(vr, 2)} V`} />
        <Readout label="Estado" value={vs < 0 ? "Corte en inversa" : conducting ? "Conduce en directa" : "No conduce"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
