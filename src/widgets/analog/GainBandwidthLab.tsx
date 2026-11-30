import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, dbV, fixed, formatSI, sig, tex, trace } from "@/lab"

const A0 = 1e5 // open-loop gain at DC: 100 dB, typical for all three parts

const PARTS = {
  LM358: 1e6,
  TL072: 3e6,
  NE5532: 10e6,
} as const
type Part = keyof typeof PARTS

/**
 * Gain–bandwidth trade-off of a non-inverting amplifier built on a one-pole op-amp:
 * A(f) = A0 / (1 + j·f/fp), fp = GBW / A0, closed loop = A / (1 + A/G).
 */
export function GainBandwidthLab() {
  const [gain, setGain] = React.useState(100)
  const [part, setPart] = React.useState<Part>("LM358")

  const gbw = PARTS[part]
  const fp = gbw / A0
  const dc = A0 / (1 + A0 / gain) // a hair under the set gain, because A0 is finite
  const fc = fp * (1 + A0 / gain) // −3 dB point ≈ GBW / gain
  const openLoop = (f: number) => dbV(A0 / Math.hypot(1, f / fp))
  const closedLoop = (f: number) => dbV(dc / Math.hypot(1, f / fc))
  const at20k = dc / Math.hypot(1, 20e3 / fc)
  const audioOk = fc >= 20e3

  return (
    <Lab
      title="Más ganancia, menos ancho de banda"
      hint="Subí la ganancia y mirá cómo se acorta el tramo plano; después cambiá a un operacional más rápido."
      onReset={() => {
        setGain(100)
        setPart("LM358")
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 10, max: 1e8, log: true, label: "Frecuencia (Hz)" }}
          y={{ min: -20, max: 120, label: "Ganancia (dB)", ticks: [-20, 0, 20, 40, 60, 80, 100, 120] }}
          series={[
            { fn: openLoop, label: "Ganancia a lazo abierto del operacional", color: trace.ref, dashed: true },
            { fn: closedLoop, label: "Ganancia del amplificador armado", color: trace.voltage },
          ]}
          // the dot is the −3 dB point; its value is in the readout (a label here would sit on the open-loop line)
          markers={[{ x: fc, y: dbV(dc) - 3, color: trace.voltage }]}
          lines={[{ x: 20e3, label: "20 kHz" }]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="Ganancia fijada" value={gain} onChange={setGain} min={1} max={1000} log format={(v) => `${sig(v)} veces`} color={trace.voltage} />
        <ControlField label="Modelo de operacional">
          <Segmented
            aria-label="Modelo de operacional"
            value={part}
            onValueChange={setPart}
            options={[
              { value: "LM358", label: "LM358" },
              { value: "TL072", label: "TL072" },
              { value: "NE5532", label: "NE5532" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Producto ganancia-ancho de banda GBW" value={formatSI(gbw, "Hz")} sub={part} />
        <Readout label="Ganancia fijada" value={`${sig(gain)} veces`} sub={`${fixed(dbV(gain), 1)} dB`} />
        <Readout label="Ancho de banda (−3 dB)" value={formatSI(fc, "Hz")} color={trace.voltage} sub="≈ GBW ÷ ganancia" />
        <Readout label="Ganancia real a 20 kHz" value={`${sig(at20k)} veces`} />
      </LabReadouts>
      <LabNote tone={audioOk ? "neutral" : "warn"}>
        {audioOk ? (
          <>
            <Tex>{String.raw`${tex.num(sig(gain))} \times ${tex.si(fc, "Hz")} \approx ${tex.si(gbw, "Hz")}`}</Tex>
            : el producto de ganancia por ancho de banda casi no cambia. Dentro del ancho de banda la ganancia es plana; pasado ese punto, cae siguiendo la recta de la ganancia a lazo abierto.
          </>
        ) : (
          `El ancho de banda quedó en ${formatSI(fc, "Hz")}, no llega a 20 kHz: los agudos del audio se amplifican ahí solo ${sig(at20k)} veces y no ${sig(gain)}. Usá un operacional con más GBW o dividí la ganancia en dos etapas.`
        )}
      </LabNote>
    </Lab>
  )
}
