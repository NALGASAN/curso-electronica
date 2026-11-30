import * as React from "react"
import {
  Chip,
  ControlField,
  Ground,
  Junction,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  PlayButton,
  Plot,
  Rail,
  Readout,
  Resistor,
  Schematic,
  Segmented,
  SliderField,
  Switch,
  SwitchField,
  Wire,
  clamp,
  fixed,
  formatSI,
  trace,
  usePlayback,
  useTime,
} from "@/lab"
import { smoothNoise } from "./shared"

type Mode = "up" | "down" | "float"

const VDD = 3.3
/** CMOS input thresholds: above 0.7·VDD is surely 1, below 0.3·VDD surely 0. */
const VIH = 0.7 * VDD
const VIL = 0.3 * VDD
/** Interference assumed to couple into the pin node (peak). Its voltage is this current times the pull resistor. */
const I_NOISE = 2e-6
/** The scope trace shows the last second, sampled on a fixed time grid so it scrolls without shimmering. */
const WINDOW = 1
const DT = 1 / 150

/** Pin voltage at time `tau` (s) for the present wiring. */
function pinVoltage(mode: Mode, pressed: boolean, r: number, tau: number): number {
  if (mode === "float") {
    // released: nothing sets the level, the pin follows whatever couples into it
    if (!pressed) return clamp(VDD / 2 + 2.6 * (0.75 * smoothNoise(tau * 5, 1) + 0.25 * smoothNoise(tau * 23, 2)), 0, VDD)
    return 0
  }
  const wobble = r * I_NOISE * (0.7 * smoothNoise(tau * 6, 3) + 0.3 * smoothNoise(tau * 19, 4))
  if (mode === "up") return pressed ? 0 : clamp(VDD - wobble, 0, VDD)
  return pressed ? VDD : clamp(wobble, 0, VDD)
}

/**
 * A push button on an input pin, with a pull-up, a pull-down or nothing at
 * all. Shows the pin voltage as a scrolling trace and what the MCU reads;
 * without a resistor the released pin floats and the reading jumps around.
 */
export function PullResistorLab() {
  const [mode, setMode] = React.useState<Mode>("up")
  const [pressed, setPressed] = React.useState(false)
  const [r, setR] = React.useState(10000)
  const playback = usePlayback()
  const t = useTime(playback.playing)

  // the last second of pin voltage; x is "seconds ago"
  const points: [number, number][] = []
  let lo = VDD
  let hi = 0
  for (let k = Math.ceil((t - WINDOW) / DT); k * DT <= t; k++) {
    const v = pinVoltage(mode, pressed, r, k * DT)
    points.push([k * DT - t, v])
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  const vNow = pinVoltage(mode, pressed, r, t)
  points.push([0, vNow])
  lo = Math.min(lo, vNow)
  hi = Math.max(hi, vNow)

  const bit = vNow > VDD / 2 ? 1 : 0
  const reliable = lo >= VIH || hi <= VIL
  const hasR = mode !== "float"
  const i = hasR && pressed ? VDD / r : 0
  const wobble = r * I_NOISE
  const name = mode === "up" ? "Pull-up" : "Pull-down"

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (mode === "float") {
    if (pressed) {
      tone = "warn"
      note = "Mientras está apretado, el pulsador conecta el pin a masa y se lee un 0 seguro. Pero al soltarlo, el pin vuelve a quedar sin nadie que lo maneje."
    } else {
      tone = "bad"
      note = "Pin al aire: nada fija su tensión, y cualquier interferencia cercana hace saltar la lectura entre 0 y 1. El programa va a creer que alguien aprieta el pulsador sin parar."
    }
  } else if (pressed) {
    if (i > 0.002) {
      tone = "warn"
      note = `La lectura está bien, pero la resistencia es muy chica: mientras se mantiene apretado, ${formatSI(i, "A")} pasan inútilmente de la alimentación a masa.`
    } else {
      note = `Apretado, el pulsador conecta el pin directo a ${mode === "up" ? "masa" : "3.3 V"} y se lee ${bit}. Por la resistencia circulan ${formatSI(i, "A")}: despreciable.`
    }
  } else if (wobble > VIL) {
    tone = "bad"
    note = `Resistencia demasiado grande: si una interferencia cercana acopla unos 2 μA al pin, sobre ${formatSI(r, "Ω")} da ${fixed(wobble, 2)} V de variación, y el nivel ${mode === "up" ? "alto" : "bajo"} ya no es confiable.`
  } else if (wobble > 0.3) {
    tone = "warn"
    note = `Suelto se lee ${bit}, pero ${formatSI(r, "Ω")} ya es mucho: la misma interferencia da ${fixed(wobble, 2)} V de variación, y con más se leería mal.`
  } else {
    tone = "good"
    note = `Suelto, la ${name} lleva el pin a ${mode === "up" ? "3.3 V" : "0 V"} y se lee ${bit}. La entrada casi no toma corriente, así que la resistencia no tiene caída.`
  }

  /*
   * Layout (250 × 180): one column at x = 80.
   *   rail (80, 30) · upper part (80, 60): A (80, 30), B (80, 90) · node (80, 90)
   *   lower part (80, 120): A (80, 90), B (80, 150) · ground (80, 150)
   *   node → pin: (80, 90) → (151, 90); chip body x 165–235, y 55–125
   * Pull-up: resistor above, button below. Pull-down: button above, resistor below.
   */
  const buttonY = mode === "down" ? 60 : 120
  const resistorY = mode === "down" ? 120 : 60
  const toggle = () => setPressed((p) => !p)

  return (
    <Lab
      title="Pulsador, pull-up y pull-down"
      hint="Probá las tres conexiones, apretá y soltá el pulsador, y mirá la tensión del pin y lo que lee el microcontrolador. Después llevá la resistencia a los dos extremos."
      actions={<PlayButton playback={playback} />}
      onReset={() => {
        setMode("up")
        setPressed(false)
        setR(10000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={250} height={180} label="Pulsador en un pin de entrada del microcontrolador, con pull-up o pull-down">
            {hasR ? (
              <Rail x={80} y={30} label="3.3 V" />
            ) : (
              <Label x={80} y={56} muted>
                Nada conectado
              </Label>
            )}
            {hasR && <Resistor x={80} y={resistorY} rot={90} label={`${name}`} value={formatSI(r, "Ω")} labelSide="left" />}
            <Switch x={80} y={buttonY} rot={90} closed={pressed} onClick={toggle} ariaLabel={pressed ? "Soltar el pulsador" : "Apretar el pulsador"} />
            <Label x={64} y={buttonY + 4.5} anchor="end">
              Pulsador
            </Label>
            <Ground x={80} y={150} />
            <Wire points={[[80, 90], [151, 90]]} />
            {hasR && <Junction x={80} y={90} />}
            {/* current only flows while the button is held: rail → resistor and button → ground */}
            {hasR && <Wire points={[[80, 30], [80, 150]]} current={i} scale={0.0033} color="none" />}
            <Label x={118} y={82} color={trace.voltage}>
              {fixed(vNow, 2)} V
            </Label>
            <Chip x={200} y={90} w={70} h={70} left={["GPIO"]} />
            <Label x={200} y={77} weight={600}>
              Leído {bit}
            </Label>
            <Label x={200} y={114} muted>
              Microcontrolador
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: -WINDOW, max: 0, label: "tiempo (s)", ticks: [-1, -0.75, -0.5, -0.25, 0] }}
            y={{ min: -0.3, max: 3.7, label: "Tensión en el pin (V)", ticks: [0, 1, 2, 3] }}
            series={[{ points, label: "Tensión en el pin", color: trace.voltage }]}
            lines={[
              { y: VIH, label: "más de 2.31 V cuenta como 1" },
              { y: VIL, label: "menos de 0.99 V cuenta como 0" },
            ]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="Conexión externa del pin">
          <Segmented
            aria-label="Conexión externa del pin"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "up", label: "Pull-up" },
              { value: "down", label: "Pull-down" },
              { value: "float", label: "Al aire" },
            ]}
          />
        </ControlField>
        <SwitchField label="Mantener apretado" checked={pressed} onChange={setPressed} hint="también podés tocar el pulsador en el dibujo" />
        <SliderField label="Valor de la resistencia" value={r} onChange={setR} min={100} max={1e6} log snap="E12" unit="Ω" disabled={!hasR} />
      </LabControls>
      <LabReadouts>
        <Readout label="Tensión en el pin" value={`${fixed(vNow, 2)} V`} color={trace.voltage} />
        <Readout label="El microcontrolador lee" value={bit} sub={reliable ? "Estable" : "Poco confiable"} />
        <Readout label="Corriente por la resistencia" value={formatSI(i, "A")} color={trace.current} sub="solo mientras está apretado" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
