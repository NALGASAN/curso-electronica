import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, SliderField, Tex, formatSI, trace } from "@/lab"
import { C0, formatLength } from "./kit"

/** A real wire resonates a little short of the free-space figure (end effect, finite thickness). */
const SHORTENING = 0.95

const PRESETS = [
  { label: "433 MHz", f: 433.92e6 },
  { label: "868 MHz", f: 868e6 },
  { label: "2.45 GHz", f: 2.45e9 },
  { label: "5.8 GHz", f: 5.8e9 },
]

/** Frequency → how long to cut a half-wave dipole and a quarter-wave monopole. */
export function AntennaLengthLab() {
  const [f, setF] = React.useState(433.92e6)
  const wavelength = C0 / f
  const dipole = (wavelength / 2) * SHORTENING
  const monopole = (wavelength / 4) * SHORTENING

  const where =
    monopole > 0.3
      ? `El monopolo mide ${formatLength(monopole)}: no entra en un equipo portátil. Se enrolla en bobina o se acorta con una inductancia, a costa de eficiencia y ancho de banda.`
      : monopole > 0.03
        ? `Monopolo de ${formatLength(monopole)}: ideal como antena látigo externa o de resorte.`
        : `El monopolo mide apenas ${formatLength(monopole)}: se puede dibujar en la PCB o usar una antena cerámica.`

  return (
    <Lab title="Calculadora de largo de antena" hint="Elegí una frecuencia y mirá cuánto miden un dipolo de media onda y un monopolo de cuarto de onda." onReset={() => setF(433.92e6)}>
      <LabStage>
        {/*
          300 × 170. Dipole on x = 70: arms 24…78 and 86…140, fed in the gap.
          Monopole on x = 200: 78…136 above a ground plane at y = 140.
        */}
        <Schematic width={300} height={170} label={`Dipolo de media onda de ${formatLength(dipole)} en total; monopolo de cuarto de onda de ${formatLength(monopole)}`}>
          <Label x={70} y={14}>
            Dipolo de media onda
          </Label>
          <path d="M70 24V78M70 86V140" strokeWidth={3} strokeLinecap="butt" />
          <path d="M70 78H48M70 86H48" />
          <Label x={43} y={86.5} anchor="end" size={12} muted>
            Línea
          </Label>
          <path d="M94 24V140M90 24H98M90 140H98" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <Label x={102} y={79} anchor="start" size={12} muted>
            Largo total
          </Label>
          <Label x={102} y={95} anchor="start" color={trace.voltage} weight={600}>
            {formatLength(dipole)}
          </Label>

          <Label x={200} y={14}>
            λ/4 Monopolo
          </Label>
          <path d="M200 78V136" strokeWidth={3} strokeLinecap="butt" />
          <path d="M165 140H235" />
          <path d="M171 140L165 148M183 140L177 148M195 140L189 148M207 140L201 148M219 140L213 148M231 140L225 148" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <path d="M221 78V136M217 78H225M217 136H225" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <Label x={229} y={111.5} anchor="start" color={trace.voltage} weight={600}>
            {formatLength(monopole)}
          </Label>
          <Label x={200} y={164} size={12} muted>
            Plano de tierra (la otra mitad)
          </Label>
        </Schematic>
      </LabStage>
      <LabControls>
        <SliderField label="Frecuencia de trabajo" value={f} onChange={setF} min={50e6} max={6e9} log format={(v) => formatSI(v, "Hz", 5)} />
        <ControlField label="Frecuencias comunes">
          {PRESETS.map((p) => (
            <Button key={p.label} size="sm" aria-pressed={f === p.f} className={f === p.f ? "border-foreground" : undefined} onClick={() => setF(p.f)}>
              {p.label}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Longitud de onda λ" value={formatLength(wavelength)} />
        <Readout label="Dipolo de media onda, total" value={formatLength(dipole)} color={trace.voltage} sub={<Tex>{String.raw`0.95 \times \lambda/2`}</Tex>} />
        <Readout label={<><Tex>{String.raw`\lambda/4`}</Tex> Monopolo</>} value={formatLength(monopole)} color={trace.voltage} sub={<Tex>{String.raw`0.95 \times \lambda/4`}</Tex>} />
      </LabReadouts>
      <LabNote>{where}Es el largo de un cable fino en el aire; dibujado en la placa o dentro de un gabinete plástico tiene que ser algo más corto, y manda la medición.</LabNote>
    </Lab>
  )
}
