import * as React from "react"
import { Capacitor, ControlField, Inductor, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Source, TAU, Tex, Wire, fixed, formatSI, tex, trace } from "@/lab"

type Kind = "r" | "c" | "l" | "rc"

/** Fixed parts, the same values the lesson's worked examples use. */
const R = 1000
const C = 100e-9
const L = 10e-3
/** The source: 1 V peak. */
const VP = 1
/** The current trace is drawn at 3/4 height so it stays visible when it lies on top of the voltage. */
const I_DRAWN = 0.75
const N = 400

const ohms = (v: number) => formatSI(v, "Ω")

/** One element across an AC source: who peaks first, the voltage or the current, and by how much. */
export function ImpedancePhaseLab() {
  const [kind, setKind] = React.useState<Kind>("c")
  const [freq, setFreq] = React.useState(1000)

  const xc = 1 / (TAU * freq * C)
  const xl = TAU * freq * L
  // |Z| and how far the current runs ahead of the voltage (degrees; negative = behind)
  const z = kind === "r" ? R : kind === "c" ? xc : kind === "l" ? xl : Math.hypot(R, xc)
  const lead = kind === "r" ? 0 : kind === "c" ? 90 : kind === "l" ? -90 : (Math.atan2(xc, R) * 180) / Math.PI
  const ip = VP / z

  const { v, i } = React.useMemo(() => {
    const v: [number, number][] = []
    const i: [number, number][] = []
    const rad = (lead * Math.PI) / 180
    for (let k = 0; k <= N; k++) {
      const x = (2 * k) / N // time in periods
      v.push([x, Math.sin(TAU * x)])
      i.push([x, I_DRAWN * Math.sin(TAU * x + rad)])
    }
    return { v, i }
  }, [lead])

  const hz = formatSI(freq, "Hz")
  const amps = formatSI(ip, "A")
  const phaseText = lead === 0 ? "En fase" : `La corriente ${lead > 0 ? "adelanta" : "atrasa"} ${fixed(Math.abs(lead), kind === "rc" ? 1 : 0)}°`
  const nearShort = z < 5

  let note: React.ReactNode
  if (kind === "r") {
    note = `Resistencia: corriente y tensión llegan al pico juntas. Con cualquier frecuencia, la impedancia es ${ohms(R)} y la corriente pico, ${amps}.`
  } else if (kind === "c") {
    note = nearShort
      ? `Capacitor: a ${hz} la reactancia es de solo ${ohms(xc)}; a esta frecuencia es casi un cortocircuito y 1 V empuja ${amps}. La fase no cambia: la corriente sigue adelantando 90°.`
      : `Capacitor: la corriente llega al pico un cuarto de período antes que la tensión (adelanta 90°). A ${hz}, la reactancia es ${ohms(xc)} y la corriente pico, ${amps}.`
  } else if (kind === "l") {
    note = nearShort
      ? `Inductor: a ${hz} la reactancia es de solo ${ohms(xl)}; a esta frecuencia es casi un cable y 1 V empuja ${amps}. La fase no cambia: la corriente sigue atrasando 90°.`
      : `Inductor: la corriente llega al pico un cuarto de período después que la tensión (atrasa 90°). A ${hz}, la reactancia es ${ohms(xl)} y la corriente pico, ${amps}.`
  } else {
    note =
      xc > 3 * R
        ? `La reactancia, ${ohms(xc)}, es mucho mayor que la resistencia: la impedancia total, ${ohms(z)}, la define el capacitor. La corriente adelanta ${fixed(lead, 1)}°: el conjunto se parece más a un capacitor.`
        : xc < R / 3
          ? `La reactancia es de solo ${ohms(xc)}, mucho menor que la resistencia: la impedancia total, ${ohms(z)}, es casi la de la resistencia. La corriente adelanta apenas ${fixed(lead, 1)}°: el conjunto se parece más a una resistencia.`
          : (
            <>
              En serie, la impedancia es <Tex>{String.raw`\sqrt{R^2 + X_C^2} = ${tex.si(z, "Ω")}`}</Tex>, no la suma directa, {ohms(R + xc)}. La corriente adelanta {fixed(lead, 1)}°, entre los 0° de la resistencia y los 90° del capacitor.
            </>
          )
  }

  /*
   * Schematic, 250 × 185. Loop: top wire y=50, bottom wire y=170.
   *   source  centre (40, 110) rot 90 → terminals (40, 80) and (40, 140); labels to its right, inside the loop (x ≥ 62)
   *   element centre (180, 110) rot 90 → terminals (180, 80) and (180, 140); labels to its right (x ≥ 195)
   *   RC only: R centre (110, 50) → terminals (80, 50) and (140, 50); labels above (baselines y=20 and 35)
   */
  const element =
    kind === "l" ? (
      <Inductor x={180} y={110} rot={90} label="L" value={formatSI(L, "H")} />
    ) : kind === "r" ? (
      <Resistor x={180} y={110} rot={90} label="R" value={ohms(R)} />
    ) : (
      <Capacitor x={180} y={110} rot={90} label="C" value={formatSI(C, "F")} />
    )

  return (
    <Lab
      title="Tensión y corriente: ¿cuál llega antes al pico?"
      hint="Conectá otro componente al generador y compará cuál de las dos curvas llega antes al pico (los puntos). Después mové la frecuencia y mirá cómo cambian el tamaño y la fase de la corriente."
      onReset={() => {
        setKind("c")
        setFreq(1000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={250} height={185} label="Lazo del generador de alterna con el componente bajo prueba">
            {kind === "rc" ? (
              <>
                <Wire
                  points={[
                    [40, 80],
                    [40, 50],
                    [80, 50],
                  ]}
                />
                <Wire
                  points={[
                    [140, 50],
                    [180, 50],
                    [180, 80],
                  ]}
                />
                <Resistor x={110} y={50} label="R" value={ohms(R)} />
              </>
            ) : (
              <Wire
                points={[
                  [40, 80],
                  [40, 50],
                  [180, 50],
                  [180, 80],
                ]}
              />
            )}
            <Wire
              points={[
                [180, 140],
                [180, 170],
                [40, 170],
                [40, 140],
              ]}
            />
            <Source x={40} y={110} rot={90} kind="ac" label="Generador" value="1 V de pico" />
            {element}
          </Schematic>
          <Plot
            height={220}
            x={{ min: 0, max: 2, label: "tiempo (períodos)", ticks: [0, 0.5, 1, 1.5, 2] }}
            y={{ min: -1.25, max: 1.25, label: "Tensión y corriente (cada una escalada a su propio pico)", ticks: [-1, 0, 1] }}
            series={[
              { points: v, label: `Tensión, pico ${formatSI(VP, "V")}`, color: trace.voltage },
              { points: i, label: `Corriente, pico ${amps}`, color: trace.current, dashed: true },
            ]}
            markers={[
              { x: 1.25, y: 1, color: trace.voltage },
              { x: 1.25 - lead / 360, y: I_DRAWN, color: trace.current },
            ]}
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="Componente conectado al generador">
          <Segmented
            aria-label="Componente conectado al generador"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "r", label: "Resistencia" },
              { value: "c", label: "Capacitor" },
              { value: "l", label: "Inductor" },
              { value: "rc", label: "RC en serie" },
            ]}
          />
        </ControlField>
        <SliderField label="Frecuencia f" value={freq} onChange={setFreq} min={10} max={1e6} log unit="Hz" />
      </LabControls>
      <LabReadouts>
        <Readout label="Módulo de la impedancia |Z|" value={ohms(z)} sub={kind === "rc" ? <Tex>{String.raw`\sqrt{R^2 + X_C^2}`}</Tex> : kind === "c" ? "Reactancia Xc" : kind === "l" ? "Reactancia XL" : "Resistencia R"} />
        <Readout label="Corriente pico" value={amps} sub={<Tex>{String.raw`1\,\mathrm{V} / |Z|`}</Tex>} color={trace.current} />
        <Readout label="Fase" value={phaseText} sub={lead === 0 ? "Picos al mismo tiempo" : lead > 0 ? "El pico de corriente llega antes" : "El pico de corriente llega después"} />
      </LabReadouts>
      <LabNote tone={nearShort ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
