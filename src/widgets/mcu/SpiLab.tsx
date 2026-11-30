import * as React from "react"
import { catVar } from "@/lib/categorical"
import { cn } from "@/lib/utils"
import {
  Button,
  ControlField,
  Input,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Readout,
  Segmented,
  SliderField,
  Timing,
  trace,
  useFrame,
  type Level,
  type TimingSpan,
} from "@/lab"
import { hex, parseHex } from "./shared"

const DEFAULT_MASTER = 0xa5
const DEFAULT_SLAVE = 0x3c
/** Slots in the diagram: 0 idle · 1 CS low · 2–17 eight clock periods (two slots each) · 18 CS still low · 19 idle. */
const N = 20
/** Animation speed of the cursor, slots per second. */
const SPEED = 5
const MOSI_COLOR = trace.second
const MISO_COLOR = trace.third

/**
 * The four lines of one byte exchange in SPI mode 0–3 (mode = CPOL·2 + CPHA).
 * Period k (k = 0 is the MSB) has its leading clock edge at slot 2 + 2k and
 * its trailing edge at 3 + 2k.
 *   CPHA 0: data changes on trailing edges, is sampled on leading edges
 *   CPHA 1: data changes on leading edges, is sampled on trailing edges
 */
function buildWaves(mode: number, master: number, slave: number) {
  const cpol = ((mode >> 1) & 1) as 0 | 1
  const cpha = (mode & 1) as 0 | 1
  const active = (1 - cpol) as 0 | 1
  const bitOf = (byte: number, k: number) => ((byte >> (7 - k)) & 1) as 0 | 1
  const cs: Level[] = []
  const sck: Level[] = []
  const mosi: Level[] = []
  const miso: Level[] = []
  for (let slot = 0; slot < N; slot++) {
    const selected = slot >= 1 && slot <= 18
    cs.push(selected ? 0 : 1)
    sck.push(slot >= 2 && slot <= 17 && slot % 2 === 0 ? active : cpol)
    // which bit sits on the data lines during this slot
    let k = cpha ? Math.floor((slot - 2) / 2) : Math.floor((slot - 1) / 2)
    if (cpha && slot === 18) k = 7 // no clock edge left to shift it away
    const live = selected && k >= 0 && k <= 7
    mosi.push(live ? bitOf(master, k) : "x")
    miso.push(!selected ? "z" : live ? bitOf(slave, k) : "x")
  }
  /** Slot positions of the eight sampling edges. */
  const edges = Array.from({ length: 8 }, (_, k) => (cpha ? 3 : 2) + 2 * k)
  /** Each data bit is valid for one slot either side of its sampling edge. */
  const spans: TimingSpan[] = edges.map((e, k) => ({ from: e - 1, to: e + 1, label: `b${7 - k}` }))
  return { cs, sck, mosi, miso, edges, spans, cpol, cpha }
}

/** Eight cells, MSB on the left. Bits that arrived from the other side are tinted and take that side's colour. */
function ShiftRegister({ title, value, arrived, ownColor, otherColor, caption }: { title: string; value: number; arrived: number; ownColor: string; otherColor: string; caption: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-caption">
        <span className="font-medium">{title}</span>
        <span className="tabular text-muted-foreground">{hex(value)}</span>
      </div>
      <div className="flex gap-1">
        {Array.from({ length: 8 }, (_, j) => {
          const foreign = j >= 8 - arrived
          return (
            <span key={j} className={cn("tabular grid h-7 min-w-0 flex-1 place-items-center rounded-sm border text-body font-medium", foreign && "bg-muted")} style={{ color: foreign ? otherColor : ownColor }}>
              {(value >> (7 - j)) & 1}
            </span>
          )
        })}
      </div>
      <p className="mt-1.5 text-caption text-muted-foreground">{caption}</p>
    </div>
  )
}

/**
 * One byte exchanged over SPI: CS, SCK, MOSI and MISO in any of the four
 * modes, the sampling edges marked, and the two shift registers that swap
 * their contents one bit per clock.
 */
export function SpiLab() {
  const [mode, setMode] = React.useState<"0" | "1" | "2" | "3">("0")
  const [masterText, setMasterText] = React.useState("A5")
  const [slaveText, setSlaveText] = React.useState("3C")
  /** Bits exchanged so far when the picture stands still. */
  const [step, setStep] = React.useState(3)
  /** Cursor position while the exchange is being played; null when still. */
  const [anim, setAnim] = React.useState<number | null>(null)

  const masterParsed = parseHex(masterText)
  const slaveParsed = parseHex(slaveText)
  const master = masterParsed ?? DEFAULT_MASTER
  const slave = slaveParsed ?? DEFAULT_SLAVE
  const { cs, sck, mosi, miso, edges, spans, cpol, cpha } = React.useMemo(() => buildWaves(Number(mode), master, slave), [mode, master, slave])

  useFrame(
    (dt) =>
      setAnim((p) => {
        if (p == null) return null
        const next = p + dt * SPEED
        return next >= N ? null : next
      }),
    anim != null,
  )

  // k bits have been exchanged once the cursor has passed k sampling edges
  const k = anim == null ? step : edges.filter((e) => e <= anim).length
  const cursor = anim != null ? anim : k === 0 ? 1.5 : k >= 8 ? undefined : edges[k - 1] + 0.5
  const masterNow = ((master << k) | (slave >> (8 - k))) & 0xff
  const slaveNow = ((slave << k) | (master >> (8 - k))) & 0xff
  const rising = cpol === cpha

  let tone: "neutral" | "good" = "neutral"
  let note: string
  if (k === 0) {
    note = `Chip select en bajo: empieza la transferencia, el reloj todavía no se movió. El maestro va a enviar ${hex(master)} y el esclavo va a responder ${hex(slave)}, los dos con el bit más significativo primero.`
  } else if (k < 8) {
    note = `Pasaron ${k} flancos de muestreo: los ${k} bits altos del maestro ya entraron al esclavo, y los ${k} bits altos del esclavo, al maestro. Los dos envían y reciben a la vez.`
  } else {
    tone = "good"
    note = `Después de 8 pulsos, los dos registros intercambiaron su contenido: el maestro recibió ${hex(slave)} y el esclavo, ${hex(master)}. El modo ${mode} muestrea en flanco ${rising ? "ascendente" : "descendente"}.`
  }
  const fixes = [masterParsed == null && `El byte del maestro no es un hexadecimal entre 00 y FF; se usa ${hex(DEFAULT_MASTER)}.`, slaveParsed == null && `El byte del esclavo no es un hexadecimal entre 00 y FF; se usa ${hex(DEFAULT_SLAVE)}.`].filter(Boolean)
  if (fixes.length) note = `${fixes.join("")}${note}`

  return (
    <Lab
      title="SPI: intercambio de un byte"
      hint="Cambiá entre los cuatro modos y mirá el nivel de reposo del reloj y el flanco de muestreo (líneas punteadas verticales). Mové la cantidad de pulsos y mirá cómo los dos registros de desplazamiento intercambian bit por bit."
      onReset={() => {
        setMode("0")
        setMasterText("A5")
        setSlaveText("3C")
        setStep(3)
        setAnim(null)
      }}
    >
      <LabStage>
        <Timing
          signals={[
            { label: "CS", values: cs, color: catVar("gray") },
            { label: "SCK", values: sck },
            { label: "MOSI", values: mosi, color: MOSI_COLOR },
            { label: "MISO", values: miso, color: MISO_COLOR },
          ]}
          spans={spans}
          marks={edges.map((at) => ({ at, color: trace.good }))}
          cursor={cursor}
          ariaLabel={`Diagrama de tiempos SPI en modo ${mode}: el maestro envía ${hex(master)} y el esclavo responde ${hex(slave)}`}
        />
        <p className="mt-2 text-caption text-muted-foreground">Las líneas punteadas verticales son los flancos de muestreo: ahí los dos leen la línea de datos. La línea doble es “indiferente”; la punteada, alta impedancia.</p>
        <div className="mt-4 grid gap-x-6 gap-y-4 @lg:grid-cols-2">
          <ShiftRegister title="Registro de desplazamiento del maestro" value={masterNow} arrived={k} ownColor={MOSI_COLOR} otherColor={MISO_COLOR} caption="sale por la izquierda → MOSI, MISO → entra por la derecha" />
          <ShiftRegister title="Registro de desplazamiento del esclavo" value={slaveNow} arrived={k} ownColor={MISO_COLOR} otherColor={MOSI_COLOR} caption="sale por la izquierda → MISO, MOSI → entra por la derecha" />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="Modo SPI">
          <Segmented
            aria-label="Modo SPI"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "0", label: "Modo 0" },
              { value: "1", label: "1" },
              { value: "2", label: "2" },
              { value: "3", label: "3" },
            ]}
          />
        </ControlField>
        <SliderField
          label="Pulsos de reloj transcurridos"
          value={k}
          onChange={(v) => {
            setAnim(null)
            setStep(Math.round(v))
          }}
          min={0}
          max={8}
          step={1}
          format={(v) => `${v} / 8`}
        />
        <ControlField label="El maestro envía (hexadecimal)">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="Byte que envía el maestro, hexadecimal" className="w-16" value={masterText} maxLength={4} onChange={(e) => setMasterText(e.target.value)} />
          <Button
            onClick={() => {
              setStep(8)
              setAnim(0)
            }}
          >
            Intercambio de un byte
          </Button>
        </ControlField>
        <ControlField label="El esclavo responde (hexadecimal)">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="Byte que responde el esclavo, hexadecimal" className="w-16" value={slaveText} maxLength={4} onChange={(e) => setSlaveText(e.target.value)} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Modo" value={`Modo ${mode}`} sub={`CPOL = ${cpol}, CPHA = ${cpha}`} />
        <Readout label="Reloj en reposo" value={cpol ? "Nivel alto" : "Nivel bajo"} />
        <Readout label="Flanco de muestreo" value={rising ? "Ascendente" : "Descendente"} sub={`${cpha ? "segundo" : "primer"} flanco de cada período`} color={trace.good} />
        <Readout label="Registro del maestro" value={hex(masterNow)} color={MOSI_COLOR} />
        <Readout label="Registro del esclavo" value={hex(slaveNow)} color={MISO_COLOR} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
