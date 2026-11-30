import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, TAU, fixed, formatSI, percent, trace } from "@/lab"

type Mode = "am" | "fm" | "ask" | "fsk" | "bpsk"

/*
 * Everything is slowed down so the carrier's cycles are visible: an 8 ms
 * window, a 3 kHz carrier, and either a 250 Hz sine or 8 bits at 1 kbit/s as
 * the baseband. Real carriers run thousands of times faster than the data.
 */
const WINDOW = 8 // ms
const CARRIER = 3 // kHz
const TONE = 0.25 // kHz, the analogue baseband
const BIT_RATE = 1 // kbit/s
const SAMPLES = 1600
const INITIAL_BITS = [1, 0, 1, 1, 0, 0, 1, 0]
const TIME_TICKS = [0, 1, 2, 3, 4, 5, 6, 7, 8]

const MODES: { value: Mode; label: string }[] = [
  { value: "am", label: "AM" },
  { value: "fm", label: "FM" },
  { value: "ask", label: "ASK" },
  { value: "fsk", label: "FSK" },
  { value: "bpsk", label: "BPSK" },
]

const INITIAL = { amDepth: 0.6, fmDev: 1.5, askDepth: 1, fskDev: 1, pskShift: 180 }

/** One baseband, five ways to put it on a carrier: the top plot is the message, the bottom plot is what goes to the antenna. */
export function ModulationLab() {
  const [mode, setMode] = React.useState<Mode>("am")
  const [bits, setBits] = React.useState(INITIAL_BITS)
  const [p, setP] = React.useState(INITIAL)
  const digital = mode === "ask" || mode === "fsk" || mode === "bpsk"
  const set = (key: keyof typeof INITIAL) => (v: number) => setP((old) => ({ ...old, [key]: v }))

  const { wave, envelope } = React.useMemo(() => {
    const wave: [number, number][] = []
    const envelope: [number, number][] = []
    const dt = WINDOW / SAMPLES
    let phase = 0 // FSK keeps its phase continuous across bit edges
    for (let i = 0; i <= SAMPLES; i++) {
      const t = i * dt
      const bit = bits[Math.min(bits.length - 1, Math.floor(t * BIT_RATE))]
      const tone = Math.sin(TAU * TONE * t)
      let y = 0
      if (mode === "am") {
        const a = 1 + p.amDepth * tone
        y = a * Math.cos(TAU * CARRIER * t)
        envelope.push([t, Math.abs(a)])
      } else if (mode === "fm") {
        // phase = ∫ 2π (fc + Δf·sin(2π fm τ)) dτ
        y = Math.cos(TAU * CARRIER * t + (p.fmDev / TONE) * (1 - Math.cos(TAU * TONE * t)))
      } else if (mode === "ask") {
        y = (bit ? 1 : 1 - p.askDepth) * Math.cos(TAU * CARRIER * t)
      } else if (mode === "fsk") {
        y = Math.cos(phase)
        phase += TAU * (CARRIER + (bit ? p.fskDev : -p.fskDev)) * dt
      } else {
        y = Math.cos(TAU * CARRIER * t + (bit ? 0 : (p.pskShift * Math.PI) / 180))
      }
      wave.push([t, y])
    }
    return { wave, envelope }
  }, [mode, bits, p])

  const bitSteps = React.useMemo(() => [...bits.map((b, i) => [i, b] as [number, number]), [bits.length, bits[bits.length - 1]] as [number, number]], [bits])

  let slider: React.ReactNode
  let readouts: { label: string; value: string; sub?: string }[]
  let note: { tone: "neutral" | "good" | "warn" | "bad"; text: string }
  if (mode === "am") {
    slider = <SliderField label="Profundidad" value={p.amDepth} onChange={set("amDepth")} min={0} max={1.5} step={0.05} format={(v) => percent(v)} color={trace.voltage} />
    readouts = [
      { label: "Profundidad", value: percent(p.amDepth) },
      { label: "Ancho de banda", value: formatSI(2 * TONE * 1000, "Hz"), sub: "2 × frecuencia de banda base" },
    ]
    note =
      p.amDepth === 0
        ? { tone: "warn", text: "Profundidad 0: la amplitud de la portadora no se mueve y no lleva información." }
        : p.amDepth > 1
          ? { tone: "bad", text: "Sobremodulación: más de 100 %, la envolvente toca cero y se da vuelta; el receptor ya no recupera la senoidal original y el audio se distorsiona." }
          : { tone: "neutral", text: "AM: la amplitud de la portadora sigue a la banda base, y la envolvente punteada es la señal original. El receptor la recupera con un diodo detector, pero cualquier interferencia en amplitud se cuela igual." }
  } else if (mode === "fm") {
    slider = <SliderField label="Desviación Δf" value={p.fmDev} onChange={set("fmDev")} min={0} max={2} step={0.05} format={(v) => formatSI(v * 1000, "Hz")} color={trace.voltage} />
    readouts = [
      { label: "Frecuencia instantánea", value: `${fixed(CARRIER - p.fmDev, 2)}–${fixed(CARRIER + p.fmDev, 2)} kHz` },
      { label: "Índice de modulación β", value: fixed(p.fmDev / TONE, 1), sub: "Δf ÷ frecuencia de banda base" },
      { label: "Ancho de banda", value: formatSI(2 * (p.fmDev + TONE) * 1000, "Hz"), sub: "2 × (Δf + frecuencia de banda base)" },
    ]
    note =
      p.fmDev === 0
        ? { tone: "warn", text: "Desviación 0: queda solo la portadora pura, sin información." }
        : { tone: "neutral", text: "FM: la amplitud nunca cambia; donde la banda base sube, las ondas se aprietan, y donde baja, se separan. La interferencia en amplitud se puede recortar, así que resiste mejor el ruido que AM; el costo es que más desviación ocupa más ancho de banda." }
  } else if (mode === "ask") {
    slider = <SliderField label="Profundidad" value={p.askDepth} onChange={set("askDepth")} min={0} max={1} step={0.05} format={(v) => percent(v)} color={trace.voltage} />
    readouts = [
      { label: "Amplitud para el 0", value: percent(1 - p.askDepth) },
      { label: "Por símbolo", value: "1 bit" },
      { label: "Ancho de banda", value: formatSI(2 * BIT_RATE * 1000, "Hz"), sub: "Unos 2 × tasa de bits" },
    ]
    note =
      p.askDepth === 0
        ? { tone: "bad", text: "Profundidad 0: el 0 y el 1 tienen la misma onda y el receptor no los distingue." }
        : p.askDepth === 1
          ? { tone: "neutral", text: "ASK al 100 % es OOK: para el 1 hay portadora y para el 0 no se transmite nada. Casi todos los controles de 433 MHz lo hacen así: el circuito más simple, y no consume mientras manda ceros." }
          : { tone: "neutral", text: `ASK: para el 0 la amplitud baja al ${percent(1 - p.askDepth)}. Cuanto menos difieren las dos amplitudes, más fácil las confunde el ruido.` }
  } else if (mode === "fsk") {
    const h = (2 * p.fskDev) / BIT_RATE
    slider = <SliderField label="Desviación Δf" value={p.fskDev} onChange={set("fskDev")} min={0} max={2} step={0.05} format={(v) => formatSI(v * 1000, "Hz")} color={trace.voltage} />
    readouts = [
      { label: "Frecuencias del 0 y del 1", value: `${fixed(CARRIER - p.fskDev, 2)} / ${fixed(CARRIER + p.fskDev, 2)} kHz` },
      { label: "Índice de modulación h", value: fixed(h, 1), sub: "2Δf ÷ tasa de bits" },
      { label: "Ancho de banda", value: formatSI(2 * (p.fskDev + BIT_RATE) * 1000, "Hz"), sub: "Unos 2 × (Δf + tasa de bits)" },
    ]
    note =
      p.fskDev === 0
        ? { tone: "bad", text: "Desviación 0: las dos frecuencias coinciden y el 0 y el 1 son iguales." }
        : h <= 0.7
          ? { tone: "neutral", text: `Índice h = ${fixed(h, 1)}: las dos frecuencias difieren tan poco que a simple vista casi no se nota, pero el receptor las distingue y se ocupa poco ancho de banda. El GFSK de Bluetooth usa h ≈ 0.5.` }
          : { tone: "neutral", text: "FSK: el 1 va un poco más arriba en frecuencia y el 0 un poco más abajo, con amplitud constante. Más desviación es más fácil de distinguir, pero ocupa más ancho de banda." }
  } else {
    slider = <SliderField label="Diferencia de fase entre 0 y 1" value={p.pskShift} onChange={set("pskShift")} min={0} max={180} step={5} unit="°" color={trace.voltage} />
    readouts = [
      { label: "Diferencia de fase", value: `${fixed(p.pskShift, 0)}°` },
      { label: "Por símbolo", value: "1 bit" },
      { label: "Ancho de banda", value: formatSI(2 * BIT_RATE * 1000, "Hz"), sub: "Unos 2 × tasa de bits" },
    ]
    note =
      p.pskShift === 0
        ? { tone: "bad", text: "Diferencia de fase 0: el 0 y el 1 tienen la misma onda y el receptor no los distingue." }
        : p.pskShift === 180
          ? { tone: "good", text: "BPSK: para el 0, la portadora se invierte (180° de diferencia). Las dos ondas son opuestas, la mayor distancia posible entre dos símbolos: por eso es la que mejor resiste el ruido. Mirá el salto brusco de la onda en el borde entre bits." }
          : { tone: "warn", text: `Diferencia de fase de solo ${fixed(p.pskShift, 0)}°: las dos ondas se parecen y, con el mismo ruido, se equivoca más que BPSK con 180°.` }
  }

  return (
    <Lab
      title="Banco de modulación"
      hint="Cambiá la modulación y mové la profundidad o la desviación: arriba, la información a enviar; abajo, la onda que va a la antena."
      onReset={() => {
        setMode("am")
        setBits(INITIAL_BITS)
        setP(INITIAL)
      }}
    >
      <LabStage>
        <div className="flex flex-col gap-3">
          {digital && (
            <div className="pl-11 pr-3.5">
              <p className="mb-1 text-caption text-muted-foreground">Los 8 bits a enviar (tocá uno para invertirlo)</p>
              <div className="grid grid-cols-8 gap-1">
                {bits.map((b, i) => (
                  <Button
                    key={i}
                    size="sm"
                    aria-label={`Bit ${i + 1}, ahora vale ${b}; tocá para invertirlo`}
                    aria-pressed={b === 1}
                    className={b ? "tabular w-full border-foreground px-0" : "tabular w-full px-0 text-muted-foreground"}
                    onClick={() => setBits((old) => old.map((v, k) => (k === i ? 1 - v : v)))}
                  >
                    {b}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <Plot
            height={digital ? 136 : 150}
            x={{ min: 0, max: WINDOW, label: "Tiempo (ms)", ticks: TIME_TICKS }}
            y={digital ? { min: -0.3, max: 1.3, ticks: [0, 1] } : { min: -1.3, max: 1.3, ticks: [-1, 0, 1] }}
            series={[digital ? { points: bitSteps, step: true, label: "Banda base: bits", color: trace.second } : { fn: (t) => Math.sin(TAU * TONE * t), label: "Banda base: senoidal de 250 Hz", color: trace.second }]}
            ariaLabel="Banda base en el tiempo"
          />
          <Plot
            height={190}
            x={{ min: 0, max: WINDOW, label: "Tiempo (ms)", ticks: TIME_TICKS }}
            y={mode === "am" ? { min: -2.6, max: 2.6, ticks: [-2, -1, 0, 1, 2] } : { min: -1.3, max: 1.3, ticks: [-1, 0, 1] }}
            series={[
              { points: wave, label: "Onda modulada", color: trace.voltage, width: 1.5 },
              ...(mode === "am"
                ? [
                    { points: envelope, label: "Envolvente", color: trace.ref, dashed: true, width: 1.5 },
                    { points: envelope.map(([t, a]) => [t, -a] as [number, number]), color: trace.ref, dashed: true, width: 1.5 },
                  ]
                : []),
            ]}
            ariaLabel="Onda modulada en el tiempo"
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="Modulación">
          <Segmented size="sm" value={mode} onValueChange={setMode} options={MODES} aria-label="Modulación" />
        </ControlField>
        {slider}
      </LabControls>
      <LabReadouts>
        <Readout label="Portadora" value={formatSI(CARRIER * 1000, "Hz")} sub="Muy ralentizada para que se vea" />
        {readouts.map((r) => (
          <Readout key={r.label} label={r.label} value={r.value} sub={r.sub} />
        ))}
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
