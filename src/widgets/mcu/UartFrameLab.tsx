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
  SliderField,
  Timing,
  fixed,
  formatSI,
  sig,
  trace,
  useFrame,
  type Level,
  type TimingMark,
  type TimingSpan,
} from "@/lab"
import { bin, hex } from "./shared"

type Parity = "none" | "even" | "odd"

/** Idle slots drawn before and after the frame. */
const IDLE = 2
/** Animation speed of the "send" cursor, bits per second. */
const SPEED = 3
const DEFAULT_CHAR = "A"

/** "A" → 'A', a space is named so it can be seen. */
function charName(code: number): string {
  return code === 0x20 ? "espacio" : `'${String.fromCharCode(code)}'`
}

/**
 * One UART frame on the wire: idle high, start bit, eight data bits (LSB
 * first), optional parity, stop bit. The receiver runs its own clock from the
 * start edge; a baud-rate mismatch moves its sample points a little more with
 * every bit, until late bits are read from the neighbouring slot.
 */
export function UartFrameLab() {
  const [text, setText] = React.useState(DEFAULT_CHAR)
  const [baud, setBaud] = React.useState<"9600" | "115200">("9600")
  const [parity, setParity] = React.useState<Parity>("none")
  const [drift, setDrift] = React.useState(2)
  /** Cursor position in slots while a frame is being "sent"; null shows the whole frame. */
  const [pos, setPos] = React.useState<number | null>(null)

  // only printable ASCII goes on the wire; anything else falls back to "A"
  const typed = text.length === 1 ? text.charCodeAt(0) : -1
  const valid = typed >= 0x20 && typed <= 0x7e
  const byte = valid ? typed : DEFAULT_CHAR.charCodeAt(0)

  // the frame, one entry per bit, in the order it leaves the pin
  const data = Array.from({ length: 8 }, (_, k) => ((byte >> k) & 1) as 0 | 1)
  const ones = data.reduce<number>((a, b) => a + b, 0)
  const frame: { name: string; level: 0 | 1 }[] = [
    { name: "Inicio", level: 0 },
    ...data.map((level, k) => ({ name: `D${k}`, level })),
    ...(parity === "none" ? [] : [{ name: "Paridad", level: ((parity === "even" ? ones : ones + 1) % 2) as 0 | 1 }]),
    { name: "Parada", level: 1 },
  ]
  const n = IDLE + frame.length + IDLE

  // receiver: sample k sits (k + 0.5) of ITS bit times after the start edge
  const rate = 1 + drift / 100
  const samples = frame.map((_, k) => {
    const at = (k + 0.5) / rate // in transmitter bit times
    const slot = Math.floor(at)
    const level: 0 | 1 = slot < frame.length ? frame[slot].level : 1 // past the stop bit the line idles high
    return { at, level, ok: slot === k }
  })
  const rxByte = samples.slice(1, 9).reduce((acc, s, k) => acc | (s.level << k), 0)
  const framingError = samples[samples.length - 1].level === 0
  const firstBad = samples.findIndex((s) => !s.ok)
  const lastShift = Math.abs(samples[samples.length - 1].at - (frame.length - 0.5))

  const tx: Level[] = [1, 1, ...frame.map((b) => b.level), 1, 1]
  const rx: Level[] = [1, 1, ...samples.map((s) => s.level), 1, 1]
  const spans: TimingSpan[] = [
    { from: 0, to: IDLE, label: "Reposo" },
    ...frame.map((b, k) => ({ from: IDLE + k, to: IDLE + k + 1, label: b.name, highlight: !samples[k].ok })),
    { from: n - IDLE, to: n, label: "Reposo" },
  ]
  const marks: TimingMark[] = samples.map((s) => ({ at: Math.min(n, IDLE + s.at), color: s.ok ? trace.good : trace.power }))

  useFrame(
    (dt) =>
      setPos((p) => {
        if (p == null) return null
        const next = p + dt * SPEED
        return next >= n ? null : next
      }),
    pos != null,
  )

  const bitTime = 1 / Number(baud)
  const sending = pos == null ? null : frame[Math.floor(pos) - IDLE]

  let tone: "neutral" | "good" | "bad" = "neutral"
  let note: string
  if (pos != null) {
    note = sending ? `Enviando “${sending.name}”: la línea TX está en nivel ${sending.level ? "alto" : "bajo"} durante ${formatSI(bitTime, "s")}.` : "Línea en reposo: TX queda en alto."
  } else if (firstBad >= 0) {
    tone = "bad"
    note = `Error de ${sig(Math.abs(drift))} %: el error se acumula bit a bit y, desde “${frame[firstBad].name}”, el punto de muestreo cae en el bit vecino. El receptor lee ${hex(rxByte)}${rxByte === byte ? " (este carácter justo se leyó bien; con otro, fallaría)" : ` en lugar de ${hex(byte)}`}${framingError ? ", y el bit de parada se leyó como 0: error de trama" : ""}.`
  } else if (drift === 0) {
    tone = "good"
    note = "Los dos lados tienen exactamente la misma velocidad: cada punto de muestreo (línea punteada vertical) cae en el medio de un bit."
  } else {
    tone = "good"
    note = `El receptor va ${sig(Math.abs(drift))} % más ${drift > 0 ? "rápido" : "lento"}: cada punto de muestreo se ${drift > 0 ? "adelanta" : "atrasa"} un poco más que el anterior, y en el bit de parada acumula ${fixed(lastShift, 2)} bits de corrimiento; todavía cae dentro del bit y lee ${hex(byte)}.`
  }
  if (!valid && pos == null) note = `Lo que hay en el campo no es un carácter ASCII imprimible; se envía ${DEFAULT_CHAR}. ${note}`

  return (
    <Lab
      title="Una trama serie"
      hint="Arriba, la forma de onda en la línea TX; abajo, cada bit que lee el receptor. Mové el error de baudios y mirá cómo se corren los puntos de muestreo (líneas punteadas)."
      onReset={() => {
        setText(DEFAULT_CHAR)
        setBaud("9600")
        setParity("none")
        setDrift(2)
        setPos(null)
      }}
    >
      <LabStage>
        <Timing
          signals={[
            { label: "TX", values: tx },
            { label: "Leído", values: rx, color: trace.second },
          ]}
          spans={spans}
          marks={marks}
          cursor={pos ?? undefined}
          minSlot={28}
          ariaLabel={`Diagrama de tiempos serie: carácter ${charName(byte)}, línea TX y bits que lee el receptor`}
        />
        <p className="mt-2 text-caption text-muted-foreground">Las líneas punteadas verticales son los instantes de muestreo del receptor. En los bits sombreados, el punto de muestreo ya cayó en otro bit.</p>
      </LabStage>
      <LabControls>
        <ControlField label="Carácter a enviar">
          <Input aria-label="Carácter a enviar" className="w-16 text-center" value={text} onChange={(e) => setText(e.target.value.slice(-1))} />
          <Button onClick={() => setPos(0)}>Enviar una trama</Button>
        </ControlField>
        <ControlField label="Baudios">
          <Segmented
            aria-label="Baudios"
            value={baud}
            onValueChange={setBaud}
            options={[
              { value: "9600", label: "9600" },
              { value: "115200", label: "115200" },
            ]}
          />
        </ControlField>
        <ControlField label="Bit de paridad">
          <Segmented
            aria-label="Bit de paridad"
            value={parity}
            onValueChange={setParity}
            options={[
              { value: "none", label: "Ninguna" },
              { value: "even", label: "Par" },
              { value: "odd", label: "Impar" },
            ]}
          />
        </ControlField>
        <SliderField label="Error de baudios del receptor" value={drift} onChange={setDrift} min={-10} max={10} step={0.5} format={(v) => `${v > 0 ? "+" : ""}${sig(v)}%`} />
      </LabControls>
      <LabReadouts>
        <Readout label="Enviado" value={`${charName(byte)} = ${hex(byte)}`} sub={`binario ${bin(byte)}, primero el bit menos significativo`} />
        <Readout label="Duración de un bit" value={formatSI(bitTime, "s")} sub={`${frame.length} bits por trama, ${formatSI(frame.length * bitTime, "s")}`} />
        <Readout
          label="El receptor lee"
          value={`${hex(rxByte)}${rxByte >= 0x20 && rxByte <= 0x7e ? ` ${charName(rxByte)}` : ""}`}
          sub={framingError ? "Error de trama: el bit de parada no es 1" : rxByte === byte ? "coincide con lo enviado" : "lectura errónea"}
          color={trace.second}
        />
        <Readout label="Corrimiento en el bit de parada" value={`${fixed(lastShift, 2)} bits`} sub="más de 0.5 bit, lectura errónea" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
