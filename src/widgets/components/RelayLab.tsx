import * as React from "react"
import {
  Battery,
  ControlField,
  Inductor,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  Lamp,
  Readout,
  Schematic,
  Segmented,
  Switch,
  SwitchField,
  Wire,
  formatSI,
  prefersReducedMotion,
  trace,
  useFrame,
} from "@/lab"

/** A common 5 V PCB relay: about 70 Ω of coil, so roughly 71 mA to hold it in. */
const V_COIL = 5
const R_COIL = 70
/** The load: a 12 V, 12 W lamp on its own supply. */
const V_LOAD = 12
const R_LAMP = 12
/** Seconds the armature takes to swing across (slowed down so it can be seen; a real one needs a few milliseconds). */
const TRAVEL = 0.12

type Contact = "no" | "nc"

/**
 * A relay as two separate circuits: a 5 V loop that energises the coil, and a
 * 12 V loop switched by the contacts. Nothing but the magnetic pull on the
 * armature links them.
 */
export function RelayLab() {
  const [pressed, setPressed] = React.useState(false)
  const [contact, setContact] = React.useState<Contact>("no")
  /** Armature position: 0 resting on the normally-closed contact, 1 pulled onto the normally-open one. */
  const [pos, setPos] = React.useState(0)
  const target = pressed ? 1 : 0
  useFrame((dt) => setPos((p) => (target > p ? Math.min(target, p + dt / TRAVEL) : Math.max(target, p - dt / TRAVEL))), pos !== target)

  const press = (on: boolean) => {
    setPressed(on)
    if (prefersReducedMotion()) setPos(on ? 1 : 0)
  }

  const iCoil = pressed ? V_COIL / R_COIL : 0
  // the armature only conducts while it actually rests on the contact the lamp is wired to
  const made = contact === "no" ? pos >= 1 : pos <= 0
  const iLoad = made ? V_LOAD / R_LAMP : 0
  const tipX = 185 - 30 * pos
  // where the armature crosses y = 100, for the dashed "mechanical link" from the coil
  const linkX = 178.2 - 16.5 * pos

  return (
    <Lab
      title="Relé: una corriente chica comanda una carga grande"
      hint="Mantené apretado el pulsador para energizar la bobina y mirá cómo se mueve la armadura. Después pasá la lámpara al contacto normal cerrado."
      onReset={() => {
        setPressed(false)
        setContact("no")
        setPos(0)
      }}
    >
      <LabStage>
        {/*
          Control loop (left): battery (30,110) + (30,80) − (30,140); push-button (70,40) from (40,40) to (100,40);
          coil (115,100) vertical from (115,70) to (115,130); bottom rail y = 170.
          Load loop (right): armature pivot (170,130); contacts NO (154,73) and NC (186,73);
          lamp (225,40) from (195,40) to (255,40); battery (270,110) + (270,80) − (270,140).
          The two loops share no wire: the left one ends at x = 115, the right one starts at x = 154.
        */}
        <Schematic width={300} height={185} label="A la izquierda, el circuito de control: fuente de 5 V, pulsador y bobina del relé. A la derecha, el circuito comandado: fuente de 12 V, lámpara y contactos del relé. No hay ningún cable entre los dos circuitos">
          <rect x={100} y={50} width={120} height={96} rx={4} stroke="var(--muted-foreground)" strokeWidth={1.25} strokeDasharray="4 4" />
          <Label x={140} y={161} muted>
            Relé
          </Label>

          {/* control loop */}
          <Wire points={[[30, 80], [30, 40], [40, 40]]} current={iCoil} />
          <Wire points={[[100, 40], [115, 40], [115, 70]]} current={iCoil} />
          <Wire points={[[115, 130], [115, 170], [30, 170], [30, 140]]} current={iCoil} />
          <Battery x={30} y={110} rot={90} label={`${V_COIL} V`} />
          <Switch x={70} y={40} closed={pressed} onClick={() => press(!pressed)} ariaLabel={pressed ? "Soltar el pulsador" : "Apretar el pulsador"} />
          <Label x={70} y={18}>
            Pulsador
          </Label>
          <Inductor x={115} y={100} rot={90} core color={pressed ? trace.current : undefined} />
          <Label x={131} y={127} anchor="start" muted>
            Bobina
          </Label>
          {/* the pull on the armature: the only link between the two sides */}
          <path d={`M130 100H${(linkX - 4).toFixed(1)}`} stroke={pressed ? trace.current : "var(--muted-foreground)"} strokeWidth={1.25} strokeDasharray="3 4" />

          {/* load loop */}
          <Wire points={[[270, 80], [270, 40], [255, 40]]} current={iLoad} />
          <Wire points={contact === "no" ? [[195, 40], [154, 40], [154, 70.5]] : [[195, 40], [186, 40], [186, 70.5]]} current={iLoad} />
          <path d={contact === "no" ? "M186 70.5V60" : "M154 70.5V60"} opacity={0.4} />
          <Wire points={[[tipX, 75.4], [170, 127.5]]} current={iLoad} width={2.5} />
          <Wire points={[[170, 132.5], [170, 170], [270, 170], [270, 140]]} current={iLoad} />
          <circle cx={154} cy={73} r={2.5} opacity={contact === "no" ? 1 : 0.4} />
          <circle cx={186} cy={73} r={2.5} opacity={contact === "nc" ? 1 : 0.4} />
          <circle cx={170} cy={130} r={2.5} />
          <Lamp x={225} y={40} brightness={made ? 1 : 0} label="Lámpara" />
          <Battery x={270} y={110} rot={90} label={`${V_LOAD} V`} labelSide="left" />
          <Label x={149} y={66} anchor="end" muted={contact !== "no"}>
            NA
          </Label>
          <Label x={191} y={66} anchor="start" muted={contact !== "nc"}>
            NC
          </Label>
        </Schematic>
      </LabStage>
      <LabControls>
        <SwitchField label="Mantené apretado" hint="Energizar la bobina" checked={pressed} onChange={press} />
        <ControlField label="Lámpara en">
          <Segmented
            aria-label="Contacto de la lámpara"
            value={contact}
            onValueChange={setContact}
            options={[
              { value: "no", label: "Normal abierto" },
              { value: "nc", label: "Normal cerrado" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Corriente de bobina (control)" value={formatSI(iCoil, "A")} color={trace.current} />
        <Readout label="Armadura" value={pressed ? "atraída" : "suelta"} />
        <Readout label="Corriente de la lámpara (carga)" value={formatSI(iLoad, "A")} color={trace.current} sub={made ? "Prendida" : "Apagada"} />
      </LabReadouts>
      <LabNote tone={made ? "good" : "neutral"}>
        {contact === "no"
          ? pressed
            ? `Pulsador apretado: por la bobina circulan unos ${formatSI(V_COIL / R_COIL, "A", 2)}, la fuerza magnética atrae la armadura, el contacto normal abierto se cierra, el circuito de ${V_LOAD} V se completa y por la lámpara circulan ${formatSI(V_LOAD / R_LAMP, "A")}. Entre los dos circuitos no hay ni un cable.`
            : "Pulsador suelto: la bobina no tiene corriente, el resorte devuelve la armadura al lado normal cerrado, el contacto normal abierto se abre y la lámpara se apaga."
          : pressed
            ? "Pulsador apretado: la armadura es atraída y se separa del contacto normal cerrado, y la lámpara se apaga. Normal cerrado quiere decir “cerrado en reposo, se abre al energizar la bobina”."
            : "Sin corriente en la bobina, la armadura apoya en el contacto normal cerrado y la lámpara queda prendida. Se usa cuando la carga tiene que seguir conectada aunque el circuito de control se quede sin energía."}
      </LabNote>
    </Lab>
  )
}
