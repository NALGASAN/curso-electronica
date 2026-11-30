import * as React from "react"
import { Arrow, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Port, Readout, Schematic, SliderField, Tex, Wire, formatSI, trace } from "@/lab"

/** Current that reads as "fast" on the wires. The sliders stop at 10 mA. */
const SCALE = 0.005

/**
 * One node, three branches. Set the current coming in (I1) and the current one
 * branch takes away (I2); KCL fixes the third: I3 = I1 − I2. When I2 is the
 * larger, I3 turns negative: its real direction is into the node.
 */
export function KclNodeLab() {
  // sliders work in mA so the steps stay exact (0.5 mA), the model in amps
  const [in1, setIn1] = React.useState(5)
  const [out2, setOut2] = React.useState(3)
  const i1 = in1 / 1000
  const i2 = out2 / 1000
  const i3 = i1 - i2
  const reversed = i3 < 0
  const mA = (v: number) => formatSI(v / 1000, "A")

  let note: string
  if (i1 === 0 && i2 === 0) note = "No circula corriente por ninguna rama. 0 = 0 + 0: la ley se sigue cumpliendo."
  else if (i3 === 0) note = `Entran ${formatSI(i1, "A")}, salen todos por la rama 2 y por la rama 3 no circula corriente.`
  else if (i2 === 0) note = `Por la rama 2 no circula corriente: los ${formatSI(i1, "A")} que entran salen todos por la rama 3.`
  else if (reversed) {
    const lead = i1 === 0 ? `I1 es 0, pero por la rama 2 tienen que salir ${formatSI(i2, "A")}. Esa corriente ` : `Por la rama 2 tienen que salir ${formatSI(i2, "A")}, más que los ${formatSI(i1, "A")} que trae I1. Los ${formatSI(-i3, "A")} que faltan `
    note = `${lead}solo pueden venir de la rama 3: I3 da negativa, lo que significa que su sentido real es el opuesto al supuesto en el dibujo; en realidad entra al nodo.`
  } else note = `Entran al nodo ${formatSI(i1, "A")} y salen ${formatSI(i2, "A")} + ${formatSI(i3, "A")}. Lo que entra, sale: en el nodo no se acumula carga.`

  return (
    <Lab
      title="Corrientes en el nodo"
      hint="Ajustá I1 e I2: I3 toma sola el valor que hace que lo que entra sea igual a lo que sale."
      onReset={() => {
        setIn1(5)
        setOut2(3)
      }}
    >
      <LabStage>
        {/*
          Node at (140, 75). I1 arrives from (30, 75); I2 leaves along the top to (270, 30); I3 along the bottom to (270, 120).
          Arrows with their values: I1 under its wire (y = 89), I2 and I3 inside the fork (y = 42 and y = 108).
        */}
        <Schematic width={300} height={150} label="Un nodo con tres ramas: una entra, dos salen">
          <Wire points={[[30, 75], [140, 75]]} current={i1} scale={SCALE} />
          <Wire points={[[140, 75], [140, 30], [270, 30]]} current={i2} scale={SCALE} />
          <Wire points={[[140, 75], [140, 120], [270, 120]]} current={i3} scale={SCALE} />
          <Junction x={140} y={75} />
          <Port x={30} y={75} />
          <Port x={270} y={30} />
          <Port x={270} y={120} />
          <Arrow from={[55, 89]} to={[115, 89]} label={`I1 = ${formatSI(i1, "A")}`} color={trace.current} />
          <Arrow from={[175, 42]} to={[235, 42]} label={`I2 = ${formatSI(i2, "A")}`} color={trace.current} />
          {reversed ? (
            <Arrow from={[235, 108]} to={[175, 108]} label={`entran ${formatSI(-i3, "A")}`} color={trace.current} />
          ) : (
            <Arrow from={[175, 108]} to={[235, 108]} label={`I3 = ${formatSI(i3, "A")}`} color={trace.current} labelSide={-1} />
          )}
        </Schematic>
      </LabStage>
      <LabControls>
        <SliderField label="I1, entrando al nodo" value={in1} onChange={setIn1} min={0} max={10} step={0.5} format={mA} color={trace.current} />
        <SliderField label="I2, saliendo por la rama 2" value={out2} onChange={setOut2} min={0} max={10} step={0.5} format={mA} color={trace.current} />
      </LabControls>
      <LabReadouts>
        <Readout label="I1 (entra)" value={formatSI(i1, "A")} color={trace.current} />
        <Readout label="I2 (sale)" value={formatSI(i2, "A")} color={trace.current} />
        <Readout label={<Tex>{"I_3 = I_1 - I_2"}</Tex>} value={formatSI(i3, "A")} color={trace.current} sub={reversed ? "signo negativo: en realidad entra" : "sale"} />
      </LabReadouts>
      <LabNote tone={reversed ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
