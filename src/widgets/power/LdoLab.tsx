import * as React from "react"
import {
  ControlField,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  Plot,
  Readout,
  Resistor,
  Schematic,
  Segmented,
  SliderField,
  Source,
  Tex,
  Wire,
  fixed,
  formatSI,
  percent,
  tex,
  trace,
} from "@/lab"

type Target = "3.3" | "5"
type Regulator = "ams1117" | "modern"
type Package = "sot23" | "sot223" | "to220"

/** Dropout voltage: how far the input must stay above the output. */
const DROPOUT: Record<Regulator, number> = { ams1117: 1.1, modern: 0.2 }
/** Junction-to-ambient thermal resistance in °C/W, typical order of magnitude on a small board without a heatsink. */
const THETA_JA: Record<Package, number> = { sot23: 250, sot223: 90, to220: 60 }
const AMBIENT = 25
/** Rated maximum junction temperature, and roughly where thermal shutdown trips. */
const T_RATED = 125
const T_SHUTDOWN = 150
/** Most low-dropout CMOS regulators are only rated for about 6 V at the input. */
const MODERN_VIN_MAX = 6
const VIN_MAX = 15

const temp = (t: number) => `${Math.round(t)} °C`

/** A linear regulator as a self-adjusting series resistor: output, heat, efficiency and junction temperature. */
export function LdoLab() {
  const [vin, setVin] = React.useState(12)
  const [target, setTarget] = React.useState<Target>("3.3")
  const [i, setI] = React.useState(0.5)
  const [regulator, setRegulator] = React.useState<Regulator>("ams1117")
  const [pkg, setPkg] = React.useState<Package>("sot223")

  const vset = Number(target)
  const dropout = DROPOUT[regulator]
  const vinMin = vset + dropout
  const regulating = vin >= vinMin
  // below "output + dropout" the pass element is fully on and the output just follows the input down
  const vout = regulating ? vset : Math.max(0, vin - dropout)
  const vdrop = vin - vout
  const heat = vdrop * i
  const efficiency = vout / vin
  const theta = THETA_JA[pkg]
  const tj = AMBIENT + heat * theta
  const rPass = vdrop / i

  let tone: "good" | "warn" | "bad" = "good"
  let note: string
  if (regulator === "modern" && vin > MODERN_VIN_MAX) {
    tone = "bad"
    note = `La mayoría de los LDO CMOS de bajo dropout solo aguantan unos ${MODERN_VIN_MAX} V de entrada: con ${formatSI(vin, "V")} se perforan directamente. Con entradas altas, elegí un modelo que las soporte o bajá primero con un DC-DC.`
  } else if (!regulating) {
    tone = "warn"
    note = `La entrada, ${formatSI(vin, "V")}, es menor que “salida + dropout” = ${formatSI(vinMin, "V")}. El transistor de paso ya está abierto al máximo y no alcanza: la salida cae a ${formatSI(vout, "V")} y sigue a la entrada en todo lo que cambie. Ya no regula.`
  } else if (tj > T_SHUTDOWN) {
    tone = "bad"
    note = `Disipa ${formatSI(heat, "W")}; según la resistencia térmica, la juntura llegaría a ${temp(tj)}. Un chip real, cerca de ${T_SHUTDOWN} °C, entra en protección térmica, corta la salida y vuelve a encender al enfriarse: el circuito se reinicia una y otra vez. Bajá la tensión de entrada o pasá a un DC-DC.`
  } else if (tj > T_RATED) {
    tone = "warn"
    note = `La juntura está en unos ${temp(tj)}, por encima de los ${T_RATED} °C de trabajo permitidos: con un poco más de calor entra en protección térmica. Usá un encapsulado que disipe mejor, más cobre en la placa o menos diferencia de tensión.`
  } else {
    note = `Disipa ${formatSI(heat, "W")} y la juntura queda en unos ${temp(tj)}: puede trabajar en forma continua. Eficiencia ${percent(efficiency)}: de cada 1 W de entrada, ${fixed(1 - efficiency, 2)} W se convierten en calor.`
  }

  return (
    <Lab
      title="Simulador de regulador lineal"
      hint="Arranca bajando de 12 V a 3.3 V con 0.5 A de carga. Bajá la tensión de entrada y mirá cómo cambian el calor y la temperatura de juntura; después probá llevarla por debajo de la salida."
      onReset={() => {
        setVin(12)
        setTarget("3.3")
        setI(0.5)
        setRegulator("ams1117")
        setPkg("sot223")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Layout (280 × 190). Top rail y = 50, bottom rail y = 170.
           * Source (40, 110) vertical: + (40, 80), − (40, 140).
           * Pass element (150, 50) horizontal: (120, 50), (180, 50).
           * Load (250, 110) vertical: (250, 80), (250, 140).
           */}
          <Schematic width={280} height={190} label="La fuente alimenta la carga a través de una resistencia en serie que se ajusta sola (el transistor de paso)">
            <Wire points={[[40, 80], [40, 50], [120, 50]]} current={i} scale={1} />
            <Wire points={[[180, 50], [250, 50], [250, 80]]} current={i} scale={1} />
            <Wire points={[[250, 140], [250, 170], [40, 170], [40, 140]]} current={i} scale={1} />
            <Source kind="dc" x={40} y={110} rot={90} label="Entrada" value={formatSI(vin, "V")} />
            <Resistor variable x={150} y={50} color={tj > T_RATED ? trace.power : undefined} />
            <Label x={150} y={24}>Transistor de paso</Label>
            <Label x={150} y={80} muted>
              Caída {formatSI(vdrop, "V")}
            </Label>
            <Label x={150} y={96} color={trace.power}>
              Calor {formatSI(heat, "W")}
            </Label>
            <Label x={215} y={38} color={trace.voltage}>
              {formatSI(vout, "V")}
            </Label>
            <Resistor x={250} y={110} rot={90} label="Carga" value={formatSI(i, "A")} labelSide="left" />
          </Schematic>
          <Plot
            height={220}
            x={{ min: 0, max: VIN_MAX, label: "Tensión de entrada (V)" }}
            y={{ min: 0, max: 6.5, label: "Tensión de salida (V)" }}
            series={[
              // stops short of the top band, where the "Entrada mínima" label sits
              { points: [[0, 0], [5.5, 5.5]], label: "Salida = entrada", color: trace.ref, dashed: true, width: 1.5 },
              { points: [[0, 0], [dropout, 0], [vinMin, vset], [VIN_MAX, vset]], label: "Salida del regulador", color: trace.voltage },
            ]}
            lines={[{ x: vinMin, label: `Entrada mínima ${formatSI(vinMin, "V")}` }]}
            markers={[{ x: vin, y: vout, label: formatSI(vout, "V"), color: trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="Tensión de entrada" value={vin} onChange={setVin} min={2} max={VIN_MAX} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="Corriente de carga" value={i} onChange={setI} min={0.01} max={1} step={0.01} unit="A" color={trace.current} />
        <ControlField label="Tensión de salida">
          <Segmented
            aria-label="Tensión de salida"
            value={target}
            onValueChange={setTarget}
            options={[
              { value: "3.3", label: "3.3 V" },
              { value: "5", label: "5 V" },
            ]}
          />
        </ControlField>
        <ControlField label="Dropout del regulador">
          <Segmented
            aria-label="Dropout del regulador"
            value={regulator}
            onValueChange={setRegulator}
            options={[
              { value: "ams1117", label: "AMS1117 (1.1 V)" },
              { value: "modern", label: "LDO (0.2 V)" },
            ]}
          />
        </ControlField>
        <ControlField label="Encapsulado (resistencia térmica típica)">
          <Segmented
            aria-label="Encapsulado"
            value={pkg}
            onValueChange={setPkg}
            options={[
              { value: "sot23", label: "SOT-23" },
              { value: "sot223", label: "SOT-223" },
              { value: "to220", label: "TO-220" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Tensión de salida" value={formatSI(vout, "V")} color={trace.voltage} />
        <Readout label={<>Calor <Tex>{String.raw`(V_{\mathrm{in}} - V_{\mathrm{out}}) \times I`}</Tex></>} value={formatSI(heat, "W")} color={trace.power} sub={`Transistor de paso: equivale a ${formatSI(rPass, "Ω")}`} />
        <Readout label={<>Eficiencia <Tex>{String.raw`\approx V_{\mathrm{out}} / V_{\mathrm{in}}`}</Tex></>} value={percent(efficiency, 1)} />
        <Readout label="Temperatura de juntura estimada" value={temp(tj)} sub={<Tex>{`${AMBIENT}\\,{}^{\\circ}\\mathrm{C} + ${tex.si(heat, "W")} \\times ${theta}\\,{}^{\\circ}\\mathrm{C/W}`}</Tex>} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
