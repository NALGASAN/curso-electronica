import * as React from "react"
import { catVar } from "@/lib/categorical"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, Segmented, SliderField, fixed, trace } from "@/lab"

type Family = "cmos33" | "cmos5" | "ttl5"

/*
 * Guaranteed levels of the three families a beginner meets (the usual JEDEC /
 * TI logic-level chart): inputs must see ≤ VIL for 0 and ≥ VIH for 1; outputs
 * promise ≤ VOL and ≥ VOH. `limit` is where an input pin's protection gives up:
 * about VCC + 0.3 V for a pin that is not 5 V tolerant.
 */
const FAMILIES: Record<Family, { name: string; vcc: number; vil: number; vih: number; vol: number; voh: number; limit: number }> = {
  cmos33: { name: "3.3 V CMOS", vcc: 3.3, vil: 0.8, vih: 2.0, vol: 0.4, voh: 2.4, limit: 3.6 },
  cmos5: { name: "5 V CMOS", vcc: 5, vil: 1.5, vih: 3.5, vol: 0.5, voh: 4.44, limit: 5.5 },
  ttl5: { name: "5 V TTL", vcc: 5, vil: 0.8, vih: 2.0, vol: 0.4, voh: 2.4, limit: 5.5 },
}

const OPTIONS: { value: Family; label: string }[] = [
  { value: "cmos33", label: "3.3 V CMOS" },
  { value: "cmos5", label: "5 V CMOS" },
  { value: "ttl5", label: "5 V TTL" },
]

const V_MAX = 5
const LOW = catVar("gray")
const WARN = "var(--warning)"
const BAD = "var(--destructive)"

// canvas: 300 × 228. Voltage runs up the page: 0 V at y = 214, 5 V at y = 24.
const yOf = (v: number) => 214 - 38 * v
const OUT_X = 82 // output bar: x 82…118
const IN_X = 176 // input bar: x 176…212
const BAR_W = 36

/** "2.0 V", "4.44 V": one decimal unless the spec needs two. */
const volts = (v: number) => `${fixed(v, Math.abs(v * 10 - Math.round(v * 10)) < 1e-9 ? 1 : 2)} V`

/** A filled band of a level bar between two voltages. */
function Band({ x, from, to, color, text }: { x: number; from: number; to: number; color: string; text?: string }) {
  const top = yOf(to)
  const h = yOf(from) - top
  return (
    <>
      <rect x={x} y={top} width={BAR_W} height={h} fill={color} fillOpacity={0.24} stroke="none" />
      {text && h >= 16 && (
        <Label x={x + BAR_W / 2} y={top + h / 2 + 4.5} weight={600}>
          {text}
        </Label>
      )}
    </>
  )
}

/**
 * The logic-level chart as a live picture: what an output of the family
 * guarantees (left bar) against what its input accepts (right bar), with a
 * pointer for the voltage actually arriving at the input.
 */
export function LogicLevelLab() {
  const [v, setV] = React.useState(3.3)
  const [family, setFamily] = React.useState<Family>("cmos5")
  const f = FAMILIES[family]
  const verdict = v > f.limit ? "over" : v >= f.vih ? "high" : v <= f.vil ? "low" : "unsure"
  const pointer = { over: BAD, high: trace.voltage, low: "var(--foreground)", unsure: WARN }[verdict]
  const verdictText = { over: "Fuera de límite", high: "1 lógico", low: "0 lógico", unsure: "Indefinido" }[verdict]
  const inTop = Math.min(f.limit, V_MAX)
  const py = yOf(v)
  // 3.3 V parts put out about 2.4–3.3 V for a 1: exactly the range a 5 V CMOS input cannot promise to read
  const mixed = family === "cmos5" && verdict === "unsure" && v >= 2.4
  return (
    <Lab
      title="Escala de niveles lógicos"
      hint="Mové la tensión de entrada y mirá si se lee como 0, como 1 o si cae en la zona indefinida. Cambiá de familia lógica y los umbrales cambian."
      onReset={() => {
        setV(3.3)
        setFamily("cmos5")
      }}
    >
      <LabStage>
        <Schematic width={300} height={228} label={`Niveles lógicos de ${f.name}: rangos garantizados de salida, rangos aceptados de entrada y la tensión de entrada actual, ${fixed(v, 2)} V`}>
          <Label x={OUT_X + BAR_W / 2} y={14} muted>
            Salida garantiza
          </Label>
          <Label x={IN_X + BAR_W / 2} y={14} muted>
            Entrada lee
          </Label>
          {/* output bar: 0…VCC, with the two guaranteed bands */}
          <Band x={OUT_X} from={0} to={f.vol} color={LOW} />
          <Band x={OUT_X} from={f.voh} to={f.vcc} color={trace.voltage} />
          <rect x={OUT_X} y={yOf(f.vcc)} width={BAR_W} height={yOf(0) - yOf(f.vcc)} stroke="var(--input)" />
          {[
            { at: f.vcc, text: `VCC ${fixed(f.vcc, f.vcc === 5 ? 0 : 1)} V` },
            { at: f.voh, text: `VOH ${volts(f.voh)}` },
            { at: f.vol, text: `VOL ${volts(f.vol)}` },
          ].map((m) => (
            <g key={m.text}>
              <path d={`M${OUT_X - 5} ${yOf(m.at)}H${OUT_X}`} />
              <Label x={OUT_X - 8} y={yOf(m.at) + 4.5} anchor="end" muted>
                {m.text}
              </Label>
            </g>
          ))}
          {/* input bar: 0…5 V, cut into "0", undefined, "1" and (for 3.3 V parts) the over-voltage zone */}
          <Band x={IN_X} from={0} to={f.vil} color={LOW} text="0" />
          <Band x={IN_X} from={f.vil} to={f.vih} color={WARN} text="Indef." />
          <Band x={IN_X} from={f.vih} to={inTop} color={trace.voltage} text="1" />
          {inTop < V_MAX && <Band x={IN_X} from={inTop} to={V_MAX} color={BAD} text="Excede" />}
          <rect x={IN_X} y={yOf(V_MAX)} width={BAR_W} height={yOf(0) - yOf(V_MAX)} stroke="var(--input)" />
          {[
            ...(inTop < V_MAX ? [{ at: inTop, text: `límite ${volts(inTop)}` }] : []),
            { at: f.vih, text: `VIH ${volts(f.vih)}` },
            { at: f.vil, text: `VIL ${volts(f.vil)}` },
          ].map((m) => (
            <g key={m.text}>
              <path d={`M${IN_X + BAR_W} ${yOf(m.at)}H${IN_X + BAR_W + 5}`} />
              <Label x={IN_X + BAR_W + 8} y={yOf(m.at) + 4.5} anchor="start" muted>
                {m.text}
              </Label>
            </g>
          ))}
          {/* the voltage arriving at the input: an arrow from the gap into the input bar */}
          <path d={`M124 ${py}H${IN_X - 7}`} stroke={pointer} strokeWidth={2.25} />
          <path d={`M${IN_X - 9} ${py - 5}L${IN_X} ${py}L${IN_X - 9} ${py + 5}Z`} fill={pointer} stroke={pointer} strokeWidth={1} />
          <Label x={146} y={py < 60 ? py + 17 : py - 7} color={pointer} weight={600}>
            {fixed(v, 2)} V
          </Label>
        </Schematic>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="Tensión de entrada" value={v} onChange={setV} min={0} max={V_MAX} step={0.05} format={(x) => `${fixed(x, 2)} V`} color={trace.voltage} />
        <ControlField label="Chip que recibe esta tensión">
          <Segmented size="sm" value={family} onValueChange={setFamily} options={OPTIONS} aria-label="Familia lógica" />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Tensión de entrada" value={`${fixed(v, 2)} V`} color={trace.voltage} />
        <Readout label="Se lee como" value={verdictText} />
        <Readout label="Margen de ruido en bajo" value={`${fixed(f.vil - f.vol, 2)} V`} sub="VIL − VOL" />
        <Readout label="Margen de ruido en alto" value={`${fixed(f.voh - f.vih, 2)} V`} sub="VOH − VIH" />
      </LabReadouts>
      <LabNote tone={verdict === "over" ? "bad" : verdict === "unsure" ? "warn" : "neutral"}>
        {verdict === "over"
          ? `${fixed(v, 2)} V supera el límite de ${volts(f.limit)} (alimentación más 0.3 V). Un pin que no tolera 5 V recibe corriente y se puede dañar. Una señal de 5 V primero se divide o pasa por un adaptador de niveles.`
          : verdict === "high"
            ? `${fixed(v, 2)} V no está por debajo de VIH (${volts(f.vih)}): la entrada ${f.name} garantiza leerlo como 1.`
            : verdict === "low"
              ? `${fixed(v, 2)} V no supera VIL (${volts(f.vil)}): la entrada ${f.name} garantiza leerlo como 0.`
              : mixed
                ? `${fixed(v, 2)} V cae en la zona indefinida. El nivel alto de un chip de 3.3 V (2.4–3.3 V) está justo acá: una entrada CMOS de 5 V necesita más de ${volts(f.vih)} para garantizar un 1.`
                : `${fixed(v, 2)} V está entre VIL y VIH: el chip no garantiza si lo lee como 0 o como 1, la salida puede saltar y la etapa de entrada consume de más.`}
      </LabNote>
    </Lab>
  )
}
