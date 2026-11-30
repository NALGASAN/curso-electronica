import * as React from "react"
import { Arrow, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Schematic, SliderField, Tex, fixed, formatSI, percent, sig, tex, trace } from "@/lab"

/** LM35: 10 mV per °C, 0 V at 0 °C. */
const SENSITIVITY = 0.01
/** ADC reference: the highest voltage it can tell apart. */
const VREF = 3.3
/** The range this thermometer is supposed to cover. */
const T_FULL = 100

/**
 * One signal chain, stage by stage: temperature → LM35 (10 mV/°C) → amplifier → ADC.
 * Shows how gain and bit count set "how many °C is one LSB", and what clipping costs.
 */
export function SensorChainLab() {
  const [temp, setTemp] = React.useState(25)
  const [gain, setGain] = React.useState(1)
  const [bits, setBits] = React.useState(12)

  const vSensor = temp * SENSITIVITY
  const vIdeal = vSensor * gain
  const vAdc = Math.min(VREF, vIdeal)
  const clipped = vIdeal > VREF * 1.0005
  const levels = 2 ** bits
  const lsb = VREF / levels
  const code = Math.min(levels - 1, Math.floor(vAdc / lsb + 1e-9))
  const degPerLsb = lsb / (SENSITIVITY * gain)
  // the temperature at which the amplified signal reaches the top of the ADC
  const tClip = VREF / (SENSITIVITY * gain)
  const vFull = T_FULL * SENSITIVITY * gain
  const willClip = vFull > VREF * 1.0005
  const used = Math.min(1, vFull / VREF)

  const tone = clipped ? "bad" : willClip ? "warn" : used >= 0.7 ? "good" : "neutral"
  const note = clipped
    ? `Amplificada debería dar ${formatSI(vIdeal, "V")}, pero el ADC llega como máximo a 3.3 V: la lectura queda clavada en ${levels - 1} y toda temperatura arriba de ${fixed(tClip, 0)} °C da el mismo número. Eso es saturación.`
    : willClip
      ? `Por ahora bien, pero arriba de ${fixed(tClip, 0)} °C satura y la mitad superior de 0–100 °C no se puede leer. Bajá la ganancia a 3.3 o menos.`
      : used >= 0.7
        ? `0–100 °C usa el ${percent(used)} del rango del ADC, sin saturar. Cada paso de la lectura vale ${sig(degPerLsb, 2)} °C.`
        : `A 100 °C la señal amplificada da apenas ${formatSI(vFull, "V")}, el ${percent(used)} del rango del ADC; el resto de los códigos queda sin usar. Subí la ganancia y cada paso valdrá menos grados.`

  return (
    <Lab
      title="Banco de la cadena de señal"
      hint="La temperatura se convierte en tensión, se amplifica y se digitaliza. Ajustá la ganancia y los bits del ADC y mirá cuántos grados vale un paso de la lectura; después subí mucho la ganancia y mirá cómo satura."
      onReset={() => {
        setTemp(25)
        setGain(1)
        setBits(12)
      }}
    >
      <LabStage>
        <div className="grid gap-4">
          {/*
            Layout (340 × 110). Blocks sit on y = 32…82, signal line at y = 57.
            sensor box x 14…84 · amplifier triangle x 148…198 · ADC box x 256…326
            row above (y 22): what each block is; row below (y 101): its live value.
          */}
          <Schematic width={340} height={110} label="Cadena de señal: el LM35 convierte la temperatura en tensión, se amplifica y entra al ADC">
            <Label x={49} y={22} size={12} muted>
              Sensor
            </Label>
            <Label x={173} y={22} size={12} muted>
              Amplificar
            </Label>
            <Label x={291} y={22} size={12} muted>
              Conversión A/D
            </Label>

            <rect x={14} y={32} width={70} height={50} rx={3} fill="var(--background)" />
            <Label x={49} y={54} weight={600}>
              LM35
            </Label>
            <Label x={49} y={71} size={12} muted>
              10 mV/°C
            </Label>

            <Arrow from={[84, 57]} to={[148, 57]} color="var(--foreground)" />
            <Label x={116} y={48} color={trace.voltage}>
              {formatSI(vSensor, "V")}
            </Label>

            <path d="M148 32V82L198 57Z" fill="var(--background)" />

            <Arrow from={[198, 57]} to={[256, 57]} color="var(--foreground)" />
            <Label x={227} y={48} color={clipped ? trace.power : trace.voltage}>
              {formatSI(vAdc, "V")}
            </Label>

            <rect x={256} y={32} width={70} height={50} rx={3} fill="var(--background)" />
            <Label x={291} y={54} weight={600}>
              ADC
            </Label>
            <Label x={291} y={71} size={12} muted>
              {bits} bits
            </Label>

            <Label x={49} y={101}>{temp} °C</Label>
            <Label x={173} y={101}>×{sig(gain)}</Label>
            <Label x={291} y={101} color={clipped ? trace.power : undefined}>
              Lectura {code}
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: 0, max: T_FULL, label: "Temperatura (°C)" }}
            y={{ min: 0, max: 4, label: "Tensión (V)" }}
            series={[
              { fn: () => VREF, label: "Tope del ADC 3.3 V", color: trace.ref, dashed: true },
              { fn: (t) => t * SENSITIVITY, label: "Salida del sensor", color: trace.second, dashed: true },
              { fn: (t) => Math.min(VREF, t * SENSITIVITY * gain), label: "Amplificada (al ADC)", color: trace.voltage },
            ]}
            markers={[{ x: temp, y: vAdc, label: formatSI(vAdc, "V"), color: clipped ? trace.power : trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Temperatura" value={temp} onChange={setTemp} min={0} max={T_FULL} step={1} format={(v) => `${v} °C`} />
        <SliderField label="Ganancia" value={gain} onChange={setGain} min={1} max={10} step={0.1} format={(v) => `×${sig(v)}`} color={trace.voltage} />
        <SliderField label="Bits del ADC" value={bits} onChange={setBits} min={8} max={16} step={2} format={(v) => `${v} bits`} />
      </LabControls>
      <LabReadouts>
        <Readout label="Salida del sensor" value={formatSI(vSensor, "V")} color={trace.second} />
        <Readout label="Amplificada" value={formatSI(vAdc, "V")} color={trace.voltage} sub={clipped ? "Saturado" : undefined} />
        <Readout label="Lectura del ADC" value={String(code)} sub={`Máx. ${levels - 1}`} />
        <Readout label="1 paso (1 LSB) vale" value={`${sig(degPerLsb, 2)} °C`} sub={<Tex>{String.raw`${tex.si(lsb, "V")} / ${tex.num(sig(SENSITIVITY * gain * 1000))}\,\mathrm{mV/{}^{\circ}C}`}</Tex>} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
