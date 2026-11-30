import * as React from "react"
import { ControlField, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, OpAmp, Plot, Port, Readout, Resistor, Schematic, Segmented, SliderField, TAU, Tex, Wire, clamp, dbV, fixed, formatSI, sig, tex, trace } from "@/lab"

const RAIL = 5 // ±5 V supply, output swings rail to rail
const WINDOW = 2 // ms: two periods of a 1 kHz sine
const SAMPLES = 400

type Mode = "inv" | "non" | "fol"

/** Inverting / non-inverting / follower: gain set by two resistors, output clipped at the supply rails. */
export function OpampGainLab() {
  const [mode, setMode] = React.useState<Mode>("inv")
  const [rf, setRf] = React.useState(47e3)
  const [rin, setRin] = React.useState(10e3)
  const [amp, setAmp] = React.useState(0.5)

  const gain = mode === "inv" ? -rf / rin : mode === "non" ? 1 + rf / rin : 1
  const ideal = Math.abs(gain) * amp
  const clipping = ideal > RAIL + 1e-9
  const peak = Math.min(ideal, RAIL)

  const { input, wanted, output } = React.useMemo(() => {
    const input: [number, number][] = []
    const wanted: [number, number][] = []
    const output: [number, number][] = []
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (WINDOW * k) / SAMPLES
      const vi = amp * Math.sin(TAU * t)
      input.push([t, vi])
      wanted.push([t, gain * vi])
      output.push([t, clamp(gain * vi, -RAIL, RAIL)])
    }
    return { input, wanted, output }
  }, [gain, amp])

  let tone: "neutral" | "bad" = "neutral"
  let note: React.ReactNode
  if (clipping) {
    tone = "bad"
    note = `La salida debería llegar a ±${formatSI(ideal, "V")}, pero la alimentación es de solo ±5 V: lo que se pasa queda aplanado (distorsión por recorte). Bajá la amplitud de entrada o la ganancia.`
  } else if (mode === "inv") {
    note =
      rf < rin ? (
        <>
          Ganancia <Tex>{String.raw`= -\frac{R_f}{R_{\mathrm{in}}} = ${tex.num(sig(gain))}`}</Tex>: Rf es menor que Rin, así que la salida es menor que la entrada. Un inversor también sirve como atenuador.
        </>
      ) : (
        <>
          Ganancia <Tex>{String.raw`= -\frac{R_f}{R_{\mathrm{in}}} = -\frac{${tex.si(rf, "Ω")}}{${tex.si(rin, "Ω")}} = ${tex.num(sig(gain))}`}</Tex>: la salida es {sig(-gain)} veces la entrada, y además invertida.
        </>
      )
  } else if (mode === "non") {
    note = (
      <>
        Ganancia <Tex>{String.raw`= 1 + \frac{R_f}{R_{\mathrm{in}}} = 1 + \frac{${tex.si(rf, "Ω")}}{${tex.si(rin, "Ω")}} = ${tex.num(sig(gain))}`}</Tex>: la salida está en fase con la entrada, y la ganancia nunca es menor que 1.
      </>
    )
  } else {
    note = "La salida sigue a la entrada tal cual: ganancia 1; no amplifica tensión, solo entrega la corriente en lugar de la fuente de señal. Rf y Rin no se usan en este circuito."
  }

  const rfText = formatSI(rf, "Ω")
  const rinText = formatSI(rin, "Ω")

  return (
    <Lab
      title="Simulador de amplificadores con operacional"
      hint="Cambiá de circuito y ajustá Rf y Rin para cambiar la ganancia; después subí la amplitud de entrada hasta que la salida choque con los rieles."
      onReset={() => {
        setMode("inv")
        setRf(47e3)
        setRin(10e3)
        setAmp(0.5)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Op-amp centre (180, 110), − on top: − (140, 96), + (140, 124), output (224, 110).
           * Feedback path leaves the output at (234, 110), runs along y = 50 and comes down to the − node (130, 96).
           * Rin (90, 96): ends (60, 96) and (120, 96). Rf (180, 50): ends (150, 50) and (210, 50).
           * The two modes swap what sits on Rin's left end (40, 96) and on the + input (≈ 100–110, 124).
           */}
          <Schematic width={300} height={170} label={mode === "inv" ? "Amplificador inversor" : mode === "non" ? "Amplificador no inversor" : "Seguidor de tensión"}>
            <OpAmp x={180} y={110} />
            <Wire points={[[224, 110], [256, 110]]} />
            <Junction x={234} y={110} />
            <Port x={256} y={110} label="Vout" color={trace.voltage} />
            {mode === "fol" ? (
              <Wire points={[[140, 96], [130, 96], [130, 50], [234, 50], [234, 110]]} />
            ) : (
              <>
                <Wire points={[[120, 96], [140, 96]]} />
                <Wire points={[[130, 96], [130, 50], [150, 50]]} />
                <Wire points={[[210, 50], [234, 50], [234, 110]]} />
                <Junction x={130} y={96} />
                <Resistor x={180} y={50} label="Rf" value={rfText} />
                <Resistor x={90} y={96} label="Rin" value={rinText} />
              </>
            )}
            {mode === "inv" ? (
              <>
                <Wire points={[[40, 96], [60, 96]]} />
                <Port x={40} y={96} label="Vin" side="top" color={trace.second} />
                <Wire points={[[140, 124], [110, 124], [110, 134]]} />
                <Ground x={110} y={134} />
                <Label x={138} y={116} anchor="end" muted>
                  Masa virtual
                </Label>
              </>
            ) : (
              <>
                <Wire points={[[100, 124], [140, 124]]} />
                <Port x={100} y={124} label="Vin" side="left" color={trace.second} />
              </>
            )}
            {mode === "non" && (
              <>
                <Wire points={[[60, 96], [40, 96], [40, 106]]} />
                <Ground x={40} y={106} />
              </>
            )}
          </Schematic>
          <Plot
            height={230}
            x={{ min: 0, max: WINDOW, label: "tiempo (ms)" }}
            y={{ min: -7.5, max: 7.5, label: "Tensión (V)", ticks: [-5, -2.5, 0, 2.5, 5] }}
            series={[
              { points: input, label: "Entrada Vin", color: trace.second, dashed: true },
              { points: output, label: "Salida Vout", color: trace.voltage },
              ...(clipping ? [{ points: wanted, label: "Salida ideal", color: trace.voltage, dashed: true, width: 1.25 }] : []),
              {
                points: [
                  [0, RAIL],
                  [WINDOW, RAIL],
                ],
                label: "Rieles ±5 V",
                color: trace.ref,
                dashed: true,
                width: 1.25,
              },
              {
                points: [
                  [0, -RAIL],
                  [WINDOW, -RAIL],
                ],
                color: trace.ref,
                dashed: true,
                width: 1.25,
              },
            ]}
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="Circuito">
          <Segmented
            aria-label="Tipo de circuito"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "inv", label: "Inversor" },
              { value: "non", label: "No inversor" },
              { value: "fol", label: "Seguidor" },
            ]}
          />
        </ControlField>
        <SliderField label="Amplitud de entrada (pico)" value={amp} onChange={setAmp} min={0.1} max={3} step={0.1} unit="V" color={trace.second} />
        <SliderField label="Resistencia de realimentación Rf" value={rf} onChange={setRf} min={1e3} max={1e6} log snap="E12" unit="Ω" disabled={mode === "fol"} />
        <SliderField label="Resistencia de entrada Rin" value={rin} onChange={setRin} min={1e3} max={100e3} log snap="E12" unit="Ω" disabled={mode === "fol"} />
      </LabControls>
      <LabReadouts>
        <Readout label="Ganancia de tensión" value={`${sig(gain)} veces`} sub={`${fixed(dbV(Math.abs(gain)), 1)} dB${gain < 0 ? ", invertida" : ""}`} />
        <Readout label="Salida pico" value={formatSI(peak, "V")} color={trace.voltage} sub={clipping ? `debería ser ${formatSI(ideal, "V")}` : undefined} />
        <Readout label="Impedancia de entrada" value={mode === "inv" ? rinText : "Altísima"} sub={mode === "inv" ? "la fuente de señal tiene que mover Rin" : "la señal entra directo a la no inversora"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
