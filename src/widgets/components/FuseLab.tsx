import * as React from "react"
import { Battery, Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Resistor, Schematic, SliderField, SwitchField, Wire, clamp, fixed, formatSI, percent, trace, useFrame } from "@/lab"

const VS = 12
/** The fuse's rated current: what it carries forever. */
const RATED = 2
/** Below this the element never gets hot enough to melt (a little above the rating, as on real fuses). */
const MIN_FUSING = 1.25 * RATED
/** Thermal time constant of the fuse element, seconds. */
const TAU_FUSE = 3
/** The most this wire can carry continuously before its insulation overheats. */
const WIRE_LIMIT = 5
/** The wire is much heavier than the fuse element, so it warms more slowly. */
const TAU_WIRE = 6

const INITIAL = { heat: 0, wire: 0, blown: false }

/**
 * A fuse between the supply and a load that can be made to draw too much.
 * Model: element and wire are each one thermal mass heated by I²R, so their
 * temperature rise follows dθ/dt = ((I / Ilimit)² − θ) / τ, with θ = 1 the
 * melting point of the element (or the limit of the wire's insulation).
 * From cold the fuse opens after t = −τ·ln(1 − (Imin / I)²): the more current, the sooner.
 */
export function FuseLab() {
  const [load, setLoad] = React.useState(1.5)
  const [fitted, setFitted] = React.useState(true)
  const [sim, setSim] = React.useState(INITIAL)

  const open = fitted && sim.blown
  const i = open ? 0 : load
  const heatTarget = fitted ? (i / MIN_FUSING) ** 2 : 0
  const wireTarget = (i / WIRE_LIMIT) ** 2
  const moving = Math.abs(sim.heat - heatTarget) > 1e-3 || Math.abs(sim.wire - wireTarget) > 1e-3
  useFrame((dt) => {
    setSim((s) => {
      const heat = s.heat + (heatTarget - s.heat) * (1 - Math.exp(-dt / TAU_FUSE))
      const wire = s.wire + (wireTarget - s.wire) * (1 - Math.exp(-dt / TAU_WIRE))
      return { heat, wire, blown: s.blown || (fitted && heat >= 1) }
    })
  }, moving)

  const willBlow = load > MIN_FUSING
  const blowTime = willBlow ? -TAU_FUSE * Math.log(1 - (MIN_FUSING / load) ** 2) : Infinity
  const blowText = blowTime < 1 ? `unos ${fixed(blowTime, 2)} s` : `unos ${fixed(blowTime, 1)} s`
  const wireHot = sim.wire >= 1
  const glow = clamp(sim.heat, 0, 1)

  let tone: "neutral" | "good" | "warn" | "bad" = "good"
  let note: string
  if (!fitted) {
    if (load > WIRE_LIMIT) {
      tone = "bad"
      note = `Sin fusible, ${formatSI(load, "A")} superan los ${WIRE_LIMIT} A que este cable aguanta en forma continua: el cable se calienta cada vez más, la aislación se ablanda y larga humo, y después viene el fuego. Para eso está el fusible.`
    } else {
      tone = "warn"
      note = "Sin fusible. Por ahora el cable aguanta esta corriente, pero si la carga entra en cortocircuito, no hay nada que corte la corriente."
    }
  } else if (sim.blown) {
    tone = "warn"
    note =
      load > RATED
        ? `El fusible se fundió y la corriente cayó a cero: se sacrificó para proteger el cable y la fuente. La carga sigue pidiendo ${formatSI(load, "A")}; si cambiás el fusible sin resolver la falla, el nuevo también se va a fundir.`
        : "El fusible se fundió y la corriente es 0. La corriente de carga volvió a estar dentro de la nominal: ahora se puede cambiar el fusible."
  } else if (load <= RATED) {
    note = `La corriente de carga, ${formatSI(load, "A")}, no supera la nominal de ${RATED} A: el fusible conduce sin fundirse.`
  } else if (!willBlow) {
    tone = "warn"
    note = "La corriente supera la nominal pero no alcanza para fundirlo: el fusible calienta, aunque puede que nunca se corte. No es un limitador preciso; cerca de la nominal reacciona muy lento."
  } else {
    tone = "warn"
    note = `La corriente es ${fixed(load / RATED, 1)} veces la nominal; el fusible se está calentando y, partiendo de frío, se funde en ${blowText}. Cuanto mayor la corriente, más rápido se corta.`
  }

  return (
    <Lab
      title="Simulador de fusible"
      hint="Subí la corriente de carga por encima de la nominal del fusible. Cuando se funda, probá qué pasa sin fusible."
      onReset={() => {
        setLoad(1.5)
        setFitted(true)
        setSim(INITIAL)
      }}
    >
      <LabStage>
        {/*
          Battery (40,100) vertical: + (40,70), − (40,130). Fuse centred (130,40): (100,40) – (160,40).
          Load (250,100) vertical: (250,70) – (250,130). Bottom rail y = 160.
        */}
        <Schematic width={300} height={186} label={`Fuente de 12 V que alimenta la carga a través de ${fitted ? `un fusible de ${RATED} A` : "un cable"}`}>
          {/* the wire warming up */}
          <path d="M40 70V40H100M160 40H250V70M250 130V160H40V130" stroke={trace.power} strokeWidth={7} opacity={clamp((sim.wire - 0.25) / 0.75, 0, 1) * 0.55} />
          <Wire points={[[40, 70], [40, 40], [100, 40]]} current={i} scale={5} />
          <Wire points={[[160, 40], [250, 40], [250, 70]]} current={i} scale={5} />
          <Wire points={[[250, 130], [250, 160], [40, 160], [40, 130]]} current={i} scale={5} />
          <Battery x={40} y={100} rot={90} label={`${VS} V`} />
          <Resistor x={250} y={100} rot={90} label="Carga" value={formatSI(VS / load, "Ω")} labelSide="left" />
          {!fitted ? (
            <path d="M100 40H160" />
          ) : open ? (
            <>
              <path d="M100 40H123l2.5 4M160 40H137l-2.5 4" />
              <rect x={114} y={33} width={32} height={14} rx={3} />
              <Label x={130} y={66} color={trace.power}>
                Fundido
              </Label>
            </>
          ) : (
            <>
              <path d="M100 40H160" />
              <path d="M116 40H144" stroke={trace.power} strokeWidth={3.5} opacity={glow} />
              <rect x={114} y={33} width={32} height={14} rx={3} />
            </>
          )}
          <Label x={130} y={20}>
            {fitted ? `Fusible de ${RATED} A` : "Sin fusible"}
          </Label>
          <Label x={145} y={150} color={trace.current}>
            I = {formatSI(i, "A")}
          </Label>
          <Label x={145} y={179} muted>
            Límite del cable: {WIRE_LIMIT} A
          </Label>
        </Schematic>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Corriente de carga" value={load} onChange={setLoad} min={0.5} max={10} step={0.1} unit="A" color={trace.current} />
        <SwitchField
          label="Con fusible"
          hint="Desactivado = puenteado con un cable"
          checked={fitted}
          onChange={(on) => {
            setFitted(on)
            // switching it back on fits a fresh fuse
            if (on) setSim((s) => ({ ...s, heat: 0, blown: false }))
          }}
        />
        <ControlField label="Fundido">
          <Button disabled={!open} onClick={() => setSim((s) => ({ ...s, heat: 0, blown: false }))}>
            Cambiar el fusible
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Corriente real" value={formatSI(i, "A")} color={trace.current} />
        <Readout label="Fusible" value={!fitted ? "No hay" : sim.blown ? "Fundido" : "Sano"} sub={fitted && !sim.blown ? `Calentamiento del fusible: ${percent(glow)}; se funde al 100 %` : undefined} />
        <Readout label="Tiempo de fusión con esta corriente" value={!fitted ? "—" : willBlow ? blowText : "No se funde"} />
        <Readout label="Calentamiento del cable" value={percent(sim.wire)} color={trace.power} sub={wireHot ? "Por encima del límite: se recalienta" : "100 % es el límite"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
