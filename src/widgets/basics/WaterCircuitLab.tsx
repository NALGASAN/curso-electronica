import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Battery, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Resistor, Schematic, SliderField, Switch, SwitchField, Wire, formatSI, lerp, trace } from "@/lab"

const WATER = catVar("teal")

/** The water analogy next to the real thing: pump ↔ battery, narrow pipe ↔ resistor, valve ↔ switch. */
export function WaterCircuitLab() {
  const [v, setV] = React.useState(6)
  const [r, setR] = React.useState(300)
  const [on, setOn] = React.useState(true)
  const i = on ? v / r : 0
  // the narrow pipe gets thinner as resistance grows (log scale, like the slider)
  const bore = lerp(13, 2.5, Math.log(r / 100) / Math.log(20))
  return (
    <Lab
      title="Circuito de agua y circuito eléctrico"
      hint="A la izquierda, agua; a la derecha, electricidad. Ajustá la tensión y la resistencia, y después probá abrir el circuito."
      onReset={() => {
        setV(6)
        setR(300)
        setOn(true)
      }}
    >
      <LabStage>
        <div className="flex flex-wrap justify-center gap-x-10 gap-y-4">
          <figure>
            <Schematic width={250} height={180} label="Circuito cerrado de agua: una bomba empuja el agua por un caño fino">
              <path d="M40 30H210V150H40Z" stroke="var(--input)" strokeWidth={16} />
              {/* the narrow section, with funnels at both ends */}
              <path d="M210 58V122" stroke="var(--sunken)" strokeWidth={18} strokeLinecap="butt" />
              <path d={`M202 58H218L${210 + bore / 2} 72V108L218 122H202L${210 - bore / 2} 108V72Z`} fill="var(--input)" stroke="none" />
              <Wire points={[[40, 150], [40, 30], [210, 30], [210, 150], [40, 150]]} current={i} scale={0.06} color="none" dotColor={WATER} />
              {/* valve */}
              <path d="M116 22L134 38V22L116 38Z" fill={on ? "var(--background)" : "currentColor"} />
              <Label x={125} y={14} muted>
                Válvula{on ? " (abierta)" : " (cerrada)"}
              </Label>
              {/* pump */}
              <circle cx={40} cy={90} r={17} fill="var(--background)" />
              <path d="M33 96L40 82L47 96Z" fill={WATER} stroke="none" />
              <Label x={64} y={86} anchor="start">
                Bomba
              </Label>
              <Label x={64} y={102} anchor="start" muted>
                da presión
              </Label>
              <Label x={194} y={86} anchor="end">
                Caño fino
              </Label>
              <Label x={194} y={102} anchor="end" muted>
                frena el caudal
              </Label>
            </Schematic>
            <figcaption className="mt-1 text-center text-caption text-muted-foreground">Agua: bomba → caño fino → vuelve a la bomba</figcaption>
          </figure>
          <figure>
            <Schematic width={250} height={180} label="Circuito cerrado con pila, interruptor y resistencia">
              <Wire points={[[40, 60], [40, 30], [95, 30]]} current={i} scale={0.06} />
              <Wire points={[[155, 30], [210, 30], [210, 60]]} current={i} scale={0.06} />
              <Wire points={[[210, 120], [210, 150], [40, 150], [40, 120]]} current={i} scale={0.06} />
              <Switch x={125} y={30} closed={on} onClick={() => setOn((o) => !o)} label="Interruptor" labelSide="bottom" />
              <Battery x={40} y={90} rot={90} label="Pila" value="da la tensión" />
              <Resistor x={210} y={90} rot={90} label="Resistencia" value="se opone a la corriente" labelSide="left" />
            </Schematic>
            <figcaption className="mt-1 text-center text-caption text-muted-foreground">Electricidad: pila → resistencia → vuelve a la pila</figcaption>
          </figure>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Tensión (presión)" value={v} onChange={setV} min={1} max={12} step={0.5} unit="V" color={trace.voltage} />
        <SliderField label="Resistencia (más fino el caño, más resistencia)" value={r} onChange={setR} min={100} max={2000} log unit="Ω" />
        <SwitchField label="Cerrar el circuito" checked={on} onChange={setOn} />
      </LabControls>
      <LabReadouts>
        <Readout label="Tensión" value={formatSI(v, "V")} color={trace.voltage} />
        <Readout label="Resistencia" value={formatSI(r, "Ω")} />
        <Readout label="Corriente" value={formatSI(i, "A")} color={trace.current} />
      </LabReadouts>
      <LabNote tone={on ? "neutral" : "warn"}>
        {on
          ? `Una tensión de ${formatSI(v, "V")} empuja las cargas a través de una resistencia de ${formatSI(r, "Ω")} y produce una corriente de ${formatSI(i, "A")}.`
          : "El circuito está abierto: la pila sigue teniendo tensión, pero las cargas no tienen camino y la corriente es 0."}
      </LabNote>
    </Lab>
  )
}
