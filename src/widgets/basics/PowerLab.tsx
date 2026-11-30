import * as React from "react"
import { Battery, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Tex, Wire, clamp, formatSI, percent, sig, trace } from "@/lab"

/** Rated power of the resistor on the bench: the three sizes the lesson's table talks about. */
const RATINGS = [
  { value: "0.1", label: "1/10 W", watts: 0.1, name: "1/10 W (SMD 0603)" },
  { value: "0.25", label: "1/4 W", watts: 0.25, name: "1/4 W (inserción común)" },
  { value: "1", label: "1 W", watts: 1, name: "1 W" },
] as const
type RatingId = (typeof RATINGS)[number]["value"]

/**
 * Battery + resistor loop where the resistor heats up with P = V² / R, beside
 * the P–V parabola. Push the voltage up and the part goes past its rating.
 */
export function PowerLab() {
  const [v, setV] = React.useState(5)
  const [r, setR] = React.useState(100)
  const [ratingId, setRatingId] = React.useState<RatingId>("0.25")
  const rating = RATINGS.find((x) => x.value === ratingId) ?? RATINGS[1]

  const i = v / r
  const p = v * i
  const ratio = p / rating.watts // 1 = exactly at the rating
  // the body shifts from the normal ink to the "heat" colour as it nears its rating, then starts to glow
  const heat = clamp(ratio, 0, 1)
  const bodyColor = `color-mix(in oklab, ${trace.power} ${Math.round(heat * 100)}%, var(--foreground))`
  const glow = clamp(ratio, 0, 3)

  let tone: "neutral" | "good" | "warn" | "bad" = "good"
  let note: string
  if (p === 0) {
    tone = "neutral"
    note = "La tensión es 0: no hay corriente y la resistencia no calienta."
  } else if (ratio <= 0.5) {
    note = `Potencia ${formatSI(p, "W")}: el ${percent(ratio)} de la nominal de ${rating.label}. Está por debajo de la mitad, con margen: puede funcionar en forma continua.`
  } else if (ratio <= 1) {
    tone = "warn"
    note = `Potencia ${formatSI(p, "W")}: ya usa el ${percent(ratio)} de la nominal de ${rating.label}. No la supera, pero la resistencia calienta bastante. En diseño se usa como mucho la mitad de la nominal.`
  } else if (ratio <= 2) {
    tone = "bad"
    note = `Potencia ${formatSI(p, "W")}: supera la nominal de ${rating.label} (${percent(ratio)}). La resistencia se sobrecalienta, cambia de color y de valor, y con el tiempo se quema. Usá una de mayor potencia nominal o subí el valor.`
  } else {
    tone = "bad"
    note = `Potencia ${formatSI(p, "W")}: ${sig(ratio, 2)} veces la nominal de ${rating.label}. Esta resistencia va a largar humo y quemarse enseguida.`
  }

  return (
    <Lab
      title="Simulador de calentamiento de una resistencia"
      hint="Ajustá la tensión y la resistencia y mirá la potencia. Cuando subas la tensión, fijate qué rápido crece la potencia."
      onReset={() => {
        setV(5)
        setR(100)
        setRatingId("0.25")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Same loop as the Ohm's law bench. Battery (40, 90): + at (40, 60), − at (40, 120).
            Resistor (210, 90): terminals (210, 60) and (210, 120). Heat lines sit right of it (x 226–240).
          */}
          <Schematic width={250} height={180} label="Pila con una resistencia que se pone roja a medida que sube la potencia">
            <Label x={125} y={19} color={trace.current}>
              I = {formatSI(i, "A")}
            </Label>
            {glow > 0.25 && <circle cx={210} cy={90} r={12 + glow * 5} fill={trace.power} stroke="none" opacity={0.06 + glow * 0.09} />}
            <Wire points={[[40, 60], [40, 30], [210, 30], [210, 60]]} current={i} scale={0.05} />
            <Wire points={[[210, 120], [210, 150], [40, 150], [40, 120]]} current={i} scale={0.05} />
            <Battery x={40} y={90} rot={90} label="Pila" value={formatSI(v, "V")} />
            <Resistor x={210} y={90} rot={90} label="Resistencia" value={formatSI(r, "Ω")} labelSide="left" color={bodyColor} />
            {ratio > 1 && (
              <g stroke={trace.power} strokeWidth={1.5} opacity={clamp(ratio - 0.6, 0.4, 1)}>
                <path d="M228 108q-5 -6 0 -12t0 -12t0 -12" />
                <path d="M239 108q-5 -6 0 -12t0 -12t0 -12" />
              </g>
            )}
            <Label x={125} y={136} color={trace.power}>
              P = {formatSI(p, "W")}
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: 0, max: 12, label: "Tensión (V)" }}
            y={{ min: 0, max: 1.5, label: "Potencia (W)" }}
            series={[{ fn: (x) => (x * x) / r, label: `Potencia de la resistencia de ${formatSI(r, "Ω")}: P = V² ÷ R`, color: trace.power }]}
            lines={[{ y: rating.watts, label: `Nominal ${rating.label}` }]}
            markers={[{ x: v, y: p, label: formatSI(p, "W"), color: trace.power }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Tensión V" value={v} onChange={setV} min={0} max={12} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="Resistencia R" value={r} onChange={setR} min={100} max={10000} log snap="E12" unit="Ω" />
        <ControlField label="Potencia nominal de la resistencia">
          <Segmented aria-label="Potencia nominal de la resistencia" size="sm" value={ratingId} onValueChange={setRatingId} options={RATINGS.map((x) => ({ value: x.value, label: x.label }))} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label={<>Corriente <Tex>{"I = V/R"}</Tex></>} value={formatSI(i, "A")} color={trace.current} />
        <Readout label={<>Potencia <Tex>{"P = VI"}</Tex></>} value={formatSI(p, "W")} color={trace.power} />
        <Readout label="De la nominal" value={percent(ratio)} sub={`Nominal ${rating.name}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
