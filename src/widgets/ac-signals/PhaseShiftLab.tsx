import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, SwitchField, TAU, formatSI, sig, trace } from "@/lab"

/** Both waves are 1 kHz, 1 V: one period is 1 ms, so the time shift is easy to read off. */
const PERIOD_MS = 1
const WINDOW_MS = 2
const N = 400

/** Two equal sine waves and the phase between them: shows phase as a shift in time, and what adding them gives. */
export function PhaseShiftLab() {
  const [phase, setPhase] = React.useState(90)
  const [showSum, setShowSum] = React.useState(false)

  const rad = (phase * Math.PI) / 180
  const { a, b, sum } = React.useMemo(() => {
    const a: [number, number][] = []
    const b: [number, number][] = []
    const sum: [number, number][] = []
    for (let k = 0; k <= N; k++) {
      const t = (WINDOW_MS * k) / N
      const va = Math.sin((TAU * t) / PERIOD_MS)
      const vb = Math.sin((TAU * t) / PERIOD_MS + rad)
      a.push([t, va])
      b.push([t, vb])
      sum.push([t, va + vb])
    }
    return { a, b, sum }
  }, [rad])

  const shift = (Math.abs(phase) / 360) * PERIOD_MS * 1e-3 // seconds
  // two equal sines add to one sine of amplitude 2·cos(φ/2); rounding hides the 1e-16 left over at 180°
  const sumAmp = Math.round(2 * Math.abs(Math.cos(rad / 2)) * 1e6) / 1e6
  // the crest of A in the second cycle, and the crest of B that belongs to it
  const crestA = 1.25 * PERIOD_MS
  const crestB = crestA - (phase / 360) * PERIOD_MS

  const relation = phase === 0 ? "En fase" : Math.abs(phase) === 180 ? "Contrafase" : phase > 0 ? "B adelanta" : "B atrasa"
  let note: string
  if (phase === 0) note = "En fase: las dos formas de onda coinciden y llegan juntas al pico. Sumadas, la amplitud se duplica."
  else if (Math.abs(phase) === 180) note = "Contrafase: cuando A está en el pico, B está en el valle. Sumadas, dan 0 en todo momento: se cancelan por completo."
  else
    note = `B ${phase > 0 ? "adelanta" : "atrasa"} ${sig(Math.abs(phase))}° respecto de A: el pico de B llega ${formatSI(shift, "s")} ${phase > 0 ? "antes" : "después"} que el de A, o sea ${sig(Math.abs(phase) / 360, 3)} períodos. La amplitud de la suma es ${formatSI(sumAmp, "V")}.`

  return (
    <Lab
      title="Desfase"
      hint="A y B son senoidales de 1 kHz y 1 V de amplitud. Mové la fase y mirá si el pico de B (el punto) se corre antes o después que el de A."
      onReset={() => {
        setPhase(90)
        setShowSum(false)
      }}
    >
      <LabStage>
        <Plot
          height={230}
          x={{ min: 0, max: WINDOW_MS, label: "tiempo (ms)" }}
          y={{ min: -2.2, max: 2.2, label: "Tensión (V)", ticks: [-2, -1, 0, 1, 2] }}
          series={[
            { points: a, label: "A (referencia)", color: trace.voltage },
            { points: b, label: "B", color: trace.second },
            ...(showSum ? [{ points: sum, label: "A + B", color: trace.third, dashed: true }] : []),
          ]}
          markers={[
            { x: crestA, y: 1, color: trace.voltage },
            { x: crestB, y: 1, color: trace.second },
          ]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="Fase de B respecto de A" value={phase} onChange={setPhase} min={-180} max={180} step={5} unit="°" color={trace.second} />
        <SwitchField label="Mostrar A + B" hint="Suma de las dos señales" checked={showSum} onChange={setShowSum} />
      </LabControls>
      <LabReadouts>
        <Readout label="Desfase" value={`${sig(Math.abs(phase))}°`} sub={relation} color={trace.second} />
        <Readout label="Diferencia de tiempo" value={formatSI(shift, "s")} sub="desfase ÷ 360° × período" />
        <Readout label="Amplitud de A + B" value={formatSI(sumAmp, "V")} sub="2 V en fase, 0 en contrafase" color={trace.third} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
