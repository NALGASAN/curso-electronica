import * as React from "react"
import { Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, OpAmp, Plot, Rail, Readout, Resistor, Schematic, SliderField, SwitchField, Wire, formatSI, parallel, percent, trace } from "@/lab"

const VS = 5
const R1 = 10e3
const R2 = 10e3
const V_OPEN = (VS * R2) / (R1 + R2) // 2.5 V with nothing connected
const I_MAX = 0.02 // what this op-amp's output can deliver

/** The divider feeding the load directly: the load sits in parallel with R2. */
const direct = (rl: number) => {
  const lower = parallel(R2, rl)
  return (VS * lower) / (R1 + lower)
}
/** Through a follower: the output copies the tap, until the output current limit. */
const buffered = (rl: number) => Math.min(V_OPEN, I_MAX * rl)

/** A loaded voltage divider, with and without a voltage follower in between. */
export function FollowerLab() {
  const [rl, setRl] = React.useState(1000)
  const [buffer, setBuffer] = React.useState(false)

  const v = buffer ? buffered(rl) : direct(rl)
  const iLoad = v / rl
  const tap = buffer ? V_OPEN : v
  const limited = buffer && I_MAX * rl < V_OPEN
  const drop = 1 - v / V_OPEN
  const color = buffer ? trace.good : trace.voltage

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: string
  if (buffer && limited) {
    tone = "warn"
    note = `Una carga de ${formatSI(rl, "Ω")} a 2.5 V pide ${formatSI(V_OPEN / rl, "A")}, más que los 20 mA que puede dar este operacional: la tensión cae a ${formatSI(v, "V")}. El seguidor tampoco puede con cualquier cosa.`
  } else if (buffer) {
    tone = "good"
    note = `La entrada del operacional no toma corriente y el divisor se queda firme en 2.5 V; la salida lo sigue y también da 2.5 V. Los ${formatSI(iLoad, "A")} que pide la carga salen todos de la alimentación del operacional.`
  } else if (drop > 0.05) {
    tone = "warn"
    note = `La carga queda en paralelo con R2: la rama de abajo pasa de 10 kΩ a ${formatSI(parallel(R2, rl), "Ω")} y la tensión cae de 2.5 V a ${formatSI(v, "V")} (un ${percent(drop)} menos).`
  } else {
    note = `La carga es mucho mayor que las resistencias del divisor y solo toma ${formatSI(iLoad, "A")}: la tensión cae apenas un ${percent(drop, 1)}. Cuanto menor la carga, más cae.`
  }

  return (
    <Lab
      title="Divisor con carga: directo y con seguidor"
      hint="Primero bajá la resistencia de carga y mirá cómo cae la tensión; después activá el seguidor."
      onReset={() => {
        setRl(1000)
        setBuffer(false)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Divider on x = 60: rail (60, 30), R1 (60, 60), tap (60, 95), R2 (60, 130), ground (60, 160).
           * Load RL (232, 140): top (232, 110), bottom (232, 170).
           * Follower: op-amp (150, 109), + on top → + (110, 95), − (110, 123), output (194, 109);
           * its supply pin meets the sloped top edge at (150, 94).
           */}
          <Schematic width={300} height={196} label={buffer ? "Divisor conectado a la carga a través de un seguidor de tensión" : "Divisor conectado directo a la carga"}>
            <Rail x={60} y={30} label="5 V" />
            <Resistor x={60} y={60} rot={90} label="R1" value="10 kΩ" labelSide="left" />
            <Wire points={[[60, 90], [60, 100]]} />
            <Resistor x={60} y={130} rot={90} label="R2" value="10 kΩ" labelSide="left" />
            <Ground x={60} y={160} />
            <Junction x={60} y={95} />
            <Resistor x={232} y={140} rot={90} label="RL" value={formatSI(rl, "Ω")} />
            <Ground x={232} y={170} />
            {buffer ? (
              <>
                <Wire points={[[60, 95], [110, 95]]} current={0} scale={0.002} />
                <Wire points={[[150, 56], [150, 94]]} current={iLoad} scale={0.002} />
                <Rail x={150} y={56} label="5 V" />
                <Wire points={[[194, 109], [194, 152], [100, 152], [100, 123], [110, 123]]} />
                <Wire points={[[194, 109], [232, 109], [232, 110]]} current={iLoad} scale={0.002} />
                <OpAmp x={150} y={109} plusOnTop />
                <Junction x={194} y={109} />
                <Label x={88} y={87} color={trace.voltage}>
                  {formatSI(tap, "V")}
                </Label>
                <Label x={240} y={99} color={color}>
                  {formatSI(v, "V")}
                </Label>
              </>
            ) : (
              <>
                <Wire points={[[60, 95], [232, 95], [232, 110]]} current={iLoad} scale={0.002} />
                <Label x={146} y={86} color={color}>
                  {formatSI(v, "V")}
                </Label>
              </>
            )}
          </Schematic>
          <Plot
            height={220}
            x={{ min: 10, max: 1e6, log: true, label: "Resistencia de carga (Ω)" }}
            y={{ min: 0, max: 3, label: "Tensión en la carga (V)" }}
            series={[
              { fn: direct, label: "Carga directa", color: trace.voltage, dashed: buffer },
              { fn: buffered, label: "Con seguidor", color: trace.good, dashed: !buffer },
            ]}
            markers={[{ x: rl, y: v, color }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="Resistencia de carga RL" value={rl} onChange={setRl} min={10} max={1e6} log snap="E12" unit="Ω" />
        <SwitchField label="Agregar seguidor de tensión" checked={buffer} onChange={setBuffer} hint="un operacional entre el divisor y la carga" />
      </LabControls>
      <LabReadouts>
        <Readout label="Divisor en vacío" value={formatSI(V_OPEN, "V")} />
        <Readout label="Tensión en la carga" value={formatSI(v, "V")} color={color} />
        <Readout label="Corriente tomada del divisor" value={buffer ? "≈ 0" : formatSI(iLoad, "A")} color={trace.current} sub={buffer ? "la entrada del operacional no toma corriente" : "todo va a la carga"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
