import * as React from "react"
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
  SwitchField,
  Timing,
  formatSI,
  trace,
  useFrame,
  type Level,
  type TimingSpan,
} from "@/lab"
import { bin, hex, parseHex } from "./shared"

const DEFAULT_ADDR = 0x48
const DEFAULT_DATA = 0x5a
/** Animation speed of the cursor, slots per second (one bit is three slots). */
const SPEED = 10

interface Bit {
  name: string
  level: 0 | 1
  /** The slave drives SDA during this bit. */
  bySlave?: boolean
}

/**
 * Build the two waveforms of one single-byte transfer.
 * Every bit takes three slots with SCL low · high · low, so SDA (which only
 * changes at a bit boundary) always changes in the middle of an SCL-low
 * stretch and is steady while SCL is high. Start and stop are the two places
 * where SDA moves while SCL is high.
 */
function buildFrame(addr: number, read: boolean, data: number, online: boolean) {
  const bits: Bit[] = []
  for (let k = 6; k >= 0; k--) bits.push({ name: `A${k}`, level: ((addr >> k) & 1) as 0 | 1 })
  bits.push({ name: read ? "R" : "W", level: read ? 1 : 0 })
  // 9th clock: the addressed slave pulls SDA low. Nobody there: the pull-up keeps it high.
  bits.push(online ? { name: "ACK", level: 0, bySlave: true } : { name: "NACK", level: 1 })
  if (online) {
    for (let k = 7; k >= 0; k--) bits.push({ name: `D${k}`, level: ((data >> k) & 1) as 0 | 1, bySlave: read })
    // write: the slave acknowledges. read: the master answers NACK after the last byte it wants.
    bits.push(read ? { name: "NACK", level: 1 } : { name: "ACK", level: 0, bySlave: true })
  }

  // idle, idle, START (SDA falls while SCL is high), then SCL goes low
  const scl: Level[] = [1, 1, 1, 0]
  const sda: Level[] = [1, 1, 0, 0]
  const spans: TimingSpan[] = [{ from: 2, to: 4, label: "S" }]
  for (const b of bits) {
    const from = scl.length
    scl.push(0, 1, 0)
    sda.push(b.level, b.level, b.level)
    spans.push({ from, to: from + 3, label: b.name, highlight: b.bySlave })
  }
  // SDA is brought low while SCL is low, SCL rises, then STOP: SDA rises while SCL is high
  const from = scl.length
  scl.push(0, 1, 1, 1, 1)
  sda.push(0, 0, 1, 1, 1)
  spans.push({ from, to: from + 3, label: "P" })
  return { bits, scl, sda, spans }
}

/**
 * One I²C transfer drawn bit by bit: start, 7-bit address, R/W, ACK, a data
 * byte, ACK, stop. Take the slave off the bus and the address goes
 * unanswered (NACK), so the master stops right there.
 */
export function I2cFrameLab() {
  const [addrText, setAddrText] = React.useState("48")
  const [dataText, setDataText] = React.useState("5A")
  const [dir, setDir] = React.useState<"w" | "r">("w")
  const [online, setOnline] = React.useState(true)
  const [pos, setPos] = React.useState<number | null>(null)

  const addrParsed = parseHex(addrText, 0x7f)
  const dataParsed = parseHex(dataText, 0xff)
  const addr = addrParsed ?? DEFAULT_ADDR
  const data = dataParsed ?? DEFAULT_DATA
  const read = dir === "r"
  const { bits, scl, sda, spans } = React.useMemo(() => buildFrame(addr, read, data, online), [addr, read, data, online])
  const n = scl.length
  const firstByte = (addr << 1) | (read ? 1 : 0)
  const reserved = addr < 0x08 || addr > 0x77

  useFrame(
    (dt) =>
      setPos((p) => {
        if (p == null) return null
        const next = p + dt * SPEED
        return next >= n ? null : next
      }),
    pos != null,
  )

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (pos != null) {
    // spans[0] is the start condition, spans[1 … bits.length] the bits, the last one the stop condition
    const idx = spans.findIndex((s) => pos >= s.from && pos < s.to)
    const bit = idx >= 1 && idx <= bits.length ? bits[idx - 1] : undefined
    if (idx < 0) note = "Bus en reposo: SCL y SDA están en alto por las pull-ups."
    else if (idx === 0) note = "Condición de inicio: con SCL todavía en alto, SDA baja primero. Todos los esclavos empiezan a escuchar la dirección."
    else if (!bit) note = "Condición de parada: SCL vuelve primero a alto y después sube SDA. El bus queda libre."
    else if (bit.name === "ACK") note = "Bit de confirmación: el esclavo lleva SDA a bajo para decir “recibido”."
    else if (bit.name === "NACK") note = online ? "El maestro no lleva SDA a bajo (NACK): es el último byte que quiere leer." : "Bit de confirmación: nadie lleva SDA a bajo y queda en alto (NACK)."
    else if (bit.name === "R" || bit.name === "W") note = `Bit de lectura/escritura = ${bit.level}: el maestro quiere ${bit.level ? "leer" : "escribir"}.`
    else if (bit.name.startsWith("A")) note = `Bit de dirección ${bit.name} = ${bit.level}; primero el más significativo.`
    else note = `Bit de datos ${bit.name} = ${bit.level}, lo envía el ${bit.bySlave ? "esclavo" : "maestro"}.`
  } else if (!online) {
    tone = "bad"
    note = `No hay esclavo en la dirección ${hex(addr)}: en el 9.º pulso nadie lleva SDA a bajo y la pull-up la deja en alto: eso es NACK. El maestro lo detecta y manda directamente la parada; los datos no se envían.`
  } else if (read) {
    note = `Lectura: el bit de lectura/escritura después de la dirección es 1. El esclavo confirma y toma SDA para enviar ${hex(data)} (los bits sombreados los maneja el esclavo). Al recibir el último byte, el maestro responde NACK: “no hace falta más”.`
  } else {
    note = `Escritura: el maestro envía la dirección ${hex(addr)} con el bit de lectura/escritura en 0, y el esclavo confirma llevando SDA a bajo; después el maestro envía el dato ${hex(data)}, el esclavo vuelve a confirmar, y al final viene la parada.`
  }
  if (pos == null) {
    const fixes = [addrParsed == null && `La dirección no es un hexadecimal entre 00 y 7F; se usa ${hex(DEFAULT_ADDR)}.`, dataParsed == null && `El dato no es un hexadecimal entre 00 y FF; se usa ${hex(DEFAULT_DATA)}.`].filter(Boolean)
    if (fixes.length) note = `${fixes.join("")}${note}`
    else if (reserved && online) {
      tone = "warn"
      note = `${hex(addr)} está en las direcciones reservadas (0x00–0x07 y 0x78–0x7F): los componentes comunes no las usan. ${note}`
    }
  }

  return (
    <Lab
      title="Una transferencia I²C"
      hint="Cambiá la dirección, el sentido y los datos, y mirá la forma de onda en las dos líneas. Después probá sacar el esclavo."
      onReset={() => {
        setAddrText("48")
        setDataText("5A")
        setDir("w")
        setOnline(true)
        setPos(null)
      }}
    >
      <LabStage>
        <Timing
          signals={[
            { label: "SCL", values: scl },
            { label: "SDA", values: sda, color: trace.second },
          ]}
          spans={spans}
          cursor={pos ?? undefined}
          minSlot={9}
          ariaLabel={`Diagrama de tiempos I²C: ${read ? "lectura" : "escritura"} de un byte en la dirección ${hex(addr)}`}
        />
        <p className="mt-2 text-caption text-muted-foreground">Los bits sombreados los maneja el esclavo en SDA. SDA solo cambia con SCL en bajo, salvo en el inicio y la parada.</p>
      </LabStage>
      <LabControls>
        <ControlField label="Dirección del esclavo (7 bits, hexadecimal)">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="Dirección del esclavo, hexadecimal" className="w-16" value={addrText} maxLength={4} onChange={(e) => setAddrText(e.target.value)} />
          <Button onClick={() => setPos(0)}>Enviar una trama</Button>
        </ControlField>
        <ControlField label="Byte de datos (hexadecimal)">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="Byte de datos, hexadecimal" className="w-16" value={dataText} maxLength={4} onChange={(e) => setDataText(e.target.value)} />
        </ControlField>
        <ControlField label="Sentido">
          <Segmented
            aria-label="Sentido"
            value={dir}
            onValueChange={setDir}
            options={[
              { value: "w", label: "Maestro escribe" },
              { value: "r", label: "Maestro lee" },
            ]}
          />
        </ControlField>
        <SwitchField label="Esclavo presente" checked={online} onChange={setOnline} hint="desactivado: no hay componente en esta dirección" />
      </LabControls>
      <LabReadouts>
        <Readout label="Dirección de 7 bits" value={hex(addr)} sub={`binario ${bin(addr, 7)}`} />
        <Readout label="Primer byte en la línea" value={hex(firstByte)} sub="dirección corrida un lugar; el último bit es lectura/escritura" />
        <Readout label="Datos" value={online ? hex(data) : "no se envió"} sub={online ? (read ? "esclavo → maestro" : "maestro → esclavo") : "nadie respondió a la dirección"} color={trace.second} />
        <Readout label="Pulsos de SCL" value={`${bits.length}`} sub={`a 100 kHz, unos ${formatSI(bits.length / 100e3, "s")}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
