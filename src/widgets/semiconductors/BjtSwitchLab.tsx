import * as React from "react"
import { Bjt, Ground, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Lamp, Plot, Port, Rail, Readout, Resistor, Schematic, SliderField, Tex, Wire, clamp, fixed, formatSI, sig, tex, trace } from "@/lab"

/*
 * NPN low-side switch, the hand-calculation model: Vbe is a fixed 0.7 V once
 * the base conducts, Ic = β·Ib until the load cannot give more, and a
 * saturated transistor keeps 0.2 V across collector–emitter.
 */
const VCC = 12
/** A 12 V, 100 mA lamp treated as a plain resistor. */
const R_LOAD = 120
const VBE = 0.7
const VCE_SAT = 0.2
const IC_SAT = (VCC - VCE_SAT) / R_LOAD
/** SOT-23 S8050. */
const P_MAX = 0.3

/** Any real current gets at least a crawl of dots, so "base flows, collector flows" always reads together. */
const flow = (i: number, scale: number) => (i > 1e-9 ? Math.max(i, scale * 0.005) : 0)

/** A 3.3 V pin switches a 12 V lamp through an NPN transistor: choose the base resistor, watch cutoff / active / saturation. */
export function BjtSwitchLab() {
  const [vin, setVin] = React.useState(3.3)
  const [rb, setRb] = React.useState(270)
  const [beta, setBeta] = React.useState(200)

  const ib = Math.max(0, (vin - VBE) / rb)
  const ic = Math.min(beta * ib, IC_SAT)
  const vce = VCC - ic * R_LOAD
  const pq = vce * ic + (ib > 0 ? VBE * ib : 0)
  const region = ib <= 0 ? "cutoff" : beta * ib < IC_SAT ? "active" : "saturated"
  /** How many times the base current exceeds the bare minimum for saturation. */
  const overdrive = (beta * ib) / IC_SAT
  const brightness = (ic / IC_SAT) ** 2

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: React.ReactNode
  if (region === "cutoff") {
    note = `Corte: la tensión de control no supera 0.7 V, no hay corriente de base y tampoco de colector. El transistor es una llave abierta: los 12 V quedan sobre él y la lámpara no prende.`
  } else if (region === "active") {
    tone = pq > P_MAX * 0.5 ? "bad" : "warn"
    note = (
      <>
        Región activa: <Tex>{String.raw`I_C = \beta I_B = ${beta} \times ${tex.si(ib, "A")} = ${tex.si(ic, "A")}`}</Tex>; la lámpara no prende a pleno. El transistor se queda con {fixed(vce, 1)} V y disipa {formatSI(pq, "W")}
        {pq > P_MAX * 0.5 ? ", y un S8050 SMD llega como máximo a 300 mW" : ""}. Como llave hay que evitar este estado: bajá la resistencia de base.
      </>
    )
  } else if (overdrive < 2) {
    tone = "warn"
    note = `Saturación justa: la corriente de base supera el mínimo en apenas ${fixed((overdrive - 1) * 100, 0)} %. Con un transistor de β un poco menor o un día más frío, vuelve a la región activa. La resistencia de base tiene que ser más chica.`
  } else if (ib > 0.02) {
    tone = "warn"
    note = `Saturado, pero la corriente de base es de ${formatSI(ib, "A")}, y la mayoría de los pines de microcontrolador no dan tanto (en general, no más de 20 mA). No hace falta una resistencia de base tan chica.`
  } else if (ic / ib > 30) {
    note = (
      <>
        Saturación, pero con poco margen: <Tex>{String.raw`I_C / I_B \approx ${tex.num(sig(ic / ib, 2))}`}</Tex>. Con este transistor de β = {beta} anda bien, pero uno con β menor que {sig(ic / ib, 2)} vuelve a la región activa. La práctica es llevar{" "}
        <Tex>{"I_C / I_B"}</Tex> a 10–20.
      </>
    )
  } else {
    tone = "good"
    note = (
      <>
        Saturación profunda: <Tex>{String.raw`I_C / I_B \approx ${tex.num(sig(ic / ib, 2))}`}</Tex>; la corriente de base es {sig(overdrive, 2)} veces el mínimo, así que aun con un transistor de β = 50 conduciría. Vce queda en {fixed(vce, 1)} V, la lámpara prende a pleno y el transistor disipa apenas {formatSI(pq, "W")}.
      </>
    )
  }

  // the plot is log–log: keep the operating point on the frame even when the currents are tiny or zero
  const markX = clamp(ib * 1000, 0.001, 100)
  const markY = clamp(ic * 1000, 0.1, 1000)

  return (
    <Lab
      title="Simulador de transistor como llave"
      hint="Un pin de 3.3 V comanda con un NPN una lámpara de 12 V y unos 100 mA. Subí la resistencia de base y mirá cuándo empieza a bajar el brillo; después probá con un β menor."
      onReset={() => {
        setVin(3.3)
        setRb(270)
        setBeta(200)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Port (40,130) → Rb (110,130): terminals (80,130) / (140,130) → base (160,130).
           * NPN (190,130): collector (204,100), emitter (204,160).
           * Lamp (204,70) vertical: terminals (204,40) / (204,100). Rail at (204,30), ground at (204,172).
           */}
          <Schematic width={300} height={196} label="El pin del microcontrolador maneja un NPN a través de la resistencia de base; el transistor hace de llave entre la lámpara y masa">
            <Wire points={[[40, 130], [80, 130]]} current={flow(ib, 0.002)} scale={0.002} />
            <Wire points={[[140, 130], [160, 130]]} current={flow(ib, 0.002)} scale={0.002} />
            <Wire points={[[204, 30], [204, 40]]} current={flow(ic, 0.03)} scale={0.03} />
            <Wire points={[[204, 160], [204, 172]]} current={flow(ic + ib, 0.03)} scale={0.03} />
            <Rail x={204} y={30} label="12 V" />
            <Lamp x={204} y={70} rot={90} brightness={brightness} label="Lámpara" />
            <Bjt x={190} y={130} label="S8050" value={`Vce ${fixed(vce, 1)} V`} color={region === "active" && pq > P_MAX * 0.5 ? trace.power : undefined} />
            <Ground x={204} y={172} />
            <Resistor x={110} y={130} label="Rb" value={formatSI(rb, "Ω")} />
            <Port x={40} y={130} label={`${fixed(vin, 2)} V`} side="bottom" color={trace.voltage} />
            <Label x={40} y={117} muted>
              Pin
            </Label>
          </Schematic>
          <div className="min-w-0">
            <Plot
              height={230}
              ariaLabel="Corriente de colector según la corriente de base: primero sube β veces, después la limita la carga"
              x={{ min: 0.001, max: 100, log: true, format: (v) => sig(v, 2), label: "Corriente de base Ib (mA)" }}
              y={{ min: 0.1, max: 1000, log: true, format: (v) => sig(v, 3), label: "Corriente de colector Ic (mA)" }}
              series={[{ fn: (x) => Math.min(beta * x, IC_SAT * 1000), label: `Ic = ${beta} × Ib, con techo en ${formatSI(IC_SAT, "A")}`, color: trace.current }]}
              markers={[{ x: markX, y: markY, label: region === "cutoff" ? "Corte" : formatSI(ic, "A"), color: trace.current }]}
              lines={[{ x: (IC_SAT * 1000) / 10, label: "Ib = Ic ÷ 10", color: trace.good }]}
            />
            <p className="mt-1 text-caption text-muted-foreground">Los dos ejes son logarítmicos: cada división es 10 veces. El tramo en diagonal es la región activa; la meseta, la saturación.</p>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Tensión de salida del pin" value={vin} onChange={setVin} min={0} max={3.3} step={0.05} format={(v) => `${fixed(v, 2)} V`} color={trace.voltage} />
        <SliderField label="Resistencia de base Rb" value={rb} onChange={setRb} min={100} max={1e6} log snap="E12" unit="Ω" />
        <SliderField label="Ganancia de corriente β" value={beta} onChange={setBeta} min={50} max={400} step={10} format={(v) => String(v)} />
      </LabControls>
      <LabReadouts>
        <Readout label="Región" value={region === "cutoff" ? "Corte" : region === "active" ? "Activa" : "Saturación"} />
        <Readout label="Corriente de base Ib" value={formatSI(ib, "A")} color={trace.current} />
        <Readout label="Corriente de colector Ic" value={formatSI(ic, "A")} color={trace.current} />
        <Readout label="Vce" value={`${fixed(vce, 2)} V`} color={trace.voltage} />
        <Readout label="Potencia en el transistor" value={formatSI(pq, "W")} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
