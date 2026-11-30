import * as React from "react"
import { Capacitor, Inductor, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Resistor, Schematic, SliderField, Source, TAU, Tex, Wire, formatSI, logspace, sig, trace } from "@/lab"

const F_MIN = 1e3
const F_MAX = 1e6

/** Series RLC driven by a 1 V source: the voltage across R (∝ current) against frequency, with f0, Q and the −3 dB bandwidth. */
export function ResonanceLab() {
  const [l, setL] = React.useState(1e-3)
  const [c, setC] = React.useState(10e-9)
  const [r, setR] = React.useState(33)

  const f0 = 1 / (TAU * Math.sqrt(l * c))
  const q = Math.sqrt(l / c) / r
  const bw = f0 / q
  // the two frequencies where the response is 1/√2: f0·(√(1 + 1/4Q²) ∓ 1/2Q)
  const half = 1 / (2 * q)
  const f1 = f0 * (Math.hypot(1, half) - half)
  const f2 = f0 * (Math.hypot(1, half) + half)

  const curve = React.useMemo(() => {
    // |V_R / V_in| = R / |Z|, with Z = R + j(XL − Xc)
    const h = (f: number) => r / Math.hypot(r, TAU * f * l - 1 / (TAU * f * c))
    const fs = logspace(F_MIN, F_MAX, 300)
    // a high-Q peak is narrower than one pixel: add points that close in on f0 geometrically so it is never skipped
    for (let k = 0; k <= 120; k++) {
      const d = (0.05 * 1.08 ** k) / (2 * q)
      fs.push(f0 * (1 + d))
      if (d < 1) fs.push(f0 * (1 - d))
    }
    fs.push(f0)
    return fs
      .filter((f) => f >= F_MIN && f <= F_MAX)
      .sort((a, b) => a - b)
      .map((f): [number, number] => [f, h(f)])
  }, [l, c, r, f0, q])

  const qText = sig(q, 3)
  let tone: "neutral" | "warn" = "neutral"
  let note: string
  if (q < 0.5) {
    tone = "warn"
    note = `Q es de solo ${qText}: la resistencia es demasiado grande y la energía se disipa apenas empieza a ir y venir entre inductor y capacitor. La curva es una loma suave que ya no elige ninguna frecuencia.`
  } else if (q >= 50) {
    tone = "warn"
    note = `Q = ${qText}: el pico es fino como una aguja y solo deja pasar ${formatSI(bw, "Hz")} alrededor de f₀. El precio es que en resonancia la tensión en el inductor y en el capacitor es Q veces la de entrada: un generador de 1 V produce ${formatSI(q, "V")} en el capacitor.`
  } else {
    note = `Frecuencia de resonancia ${formatSI(f0, "Hz")}, Q = ${qText}: las dos frecuencias en las que la salida cae a 0.707 veces el pico están separadas ${formatSI(bw, "Hz")}. Con menos R el pico se afina; con más R, se ensancha.`
  }

  /*
   * Schematic, 280 × 185. Loop: top wire y=50, bottom wire y=170.
   *   source centre (40, 110) rot 90 → terminals (40, 80) and (40, 140); labels to its right, inside the loop (x ≥ 62)
   *   L centre (100, 50) → terminals (70, 50) and (130, 50); labels above
   *   C centre (180, 50) → terminals (150, 50) and (210, 50); labels above
   *   R centre (250, 110) rot 90 → terminals (250, 80) and (250, 140); labels to its left, inside the loop (x ≤ 234)
   */
  return (
    <Lab
      title="Resonancia RLC serie"
      hint="Si cambiás L o C, el pico se corre a los costados; si cambiás R, el pico no se mueve pero se hace más agudo o más ancho. La línea gruesa sobre el pico es el ancho de banda de −3 dB."
      onReset={() => {
        setL(1e-3)
        setC(10e-9)
        setR(33)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={280} height={185} label="Generador, inductor, capacitor y resistencia en un mismo lazo">
            <Wire
              points={[
                [40, 80],
                [40, 50],
                [70, 50],
              ]}
            />
            <Wire
              points={[
                [130, 50],
                [150, 50],
              ]}
            />
            <Wire
              points={[
                [210, 50],
                [250, 50],
                [250, 80],
              ]}
            />
            <Wire
              points={[
                [250, 140],
                [250, 170],
                [40, 170],
                [40, 140],
              ]}
            />
            <Source x={40} y={110} rot={90} kind="ac" label="Generador" value="1 V de pico" />
            <Inductor x={100} y={50} label="L" value={formatSI(l, "H")} />
            <Capacitor x={180} y={50} label="C" value={formatSI(c, "F")} />
            <Resistor x={250} y={110} rot={90} label="R" value={formatSI(r, "Ω")} labelSide="left" />
          </Schematic>
          <Plot
            height={250}
            x={{ min: F_MIN, max: F_MAX, log: true, label: "Frecuencia (Hz)" }}
            y={{ min: 0, max: 1.25, label: "Tensión en R ÷ tensión de entrada", ticks: [0, 0.25, 0.5, 0.75, 1] }}
            series={[
              { points: curve, label: "Tensión en R (proporcional a la corriente del lazo)", color: trace.voltage },
              {
                points: [
                  [f1, Math.SQRT1_2],
                  [f2, Math.SQRT1_2],
                ],
                label: `Ancho de banda de −3 dB: ${formatSI(bw, "Hz")}`,
                color: trace.second,
                width: 3,
              },
            ]}
            lines={[{ x: f0, label: `f₀ ${formatSI(f0, "Hz")}` }]}
            markers={[
              { x: f1, y: Math.SQRT1_2, color: trace.second },
              { x: f2, y: Math.SQRT1_2, color: trace.second },
            ]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Inductor L" value={l} onChange={setL} min={100e-6} max={10e-3} log snap="E12" unit="H" />
        <SliderField label="Capacitor C" value={c} onChange={setC} min={1e-9} max={1e-6} log snap="E12" unit="F" />
        <SliderField label="Resistencia R" value={r} onChange={setR} min={1} max={1000} log snap="E12" unit="Ω" />
      </LabControls>
      <LabReadouts>
        <Readout label="Frecuencia de resonancia f₀" value={formatSI(f0, "Hz")} sub={<Tex>{String.raw`1/(2\pi\sqrt{LC})`}</Tex>} />
        <Readout label="Factor Q" value={qText} sub={<Tex>{String.raw`\sqrt{L/C}/R`}</Tex>} />
        <Readout label="Ancho de banda" value={formatSI(bw, "Hz")} sub={<Tex>{"f_0/Q"}</Tex>} color={trace.second} />
        <Readout label="Tensión en C en resonancia" value={formatSI(q, "V")} sub="Q veces la entrada de 1 V" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
