import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, fixed, trace } from "@/lab"

const VDD = 3.3
/** Time window of the plots, ms. */
const T_MAX = 80
const TICKS = [0, 20, 40, 60, 80]

/** One click of the button: the instants (ms) at which the contact toggles while closing, then while opening. */
interface Bounce {
  press: number[]
  release: number[]
}

/** What the lab shows before the first click: 4 falling edges on the way down, 1 more on the way up. */
const FIRST: Bounce = { press: [5, 5.9, 7.2, 8.1, 9.6, 10.5, 12], release: [33, 34.1, 35.4] }

/** A fresh, random bounce pattern. Only called from the click handler, never while rendering. */
function randomBounce(): Bounce {
  const burst = (start: number, pairs: number) => {
    const out: number[] = []
    let t = start
    for (let k = 0; k < 2 * pairs + 1; k++) {
      out.push(Math.round(t * 10) / 10)
      t += 0.8 + Math.random() * 1.2
    }
    return out
  }
  return { press: burst(5, 1 + Math.floor(Math.random() * 3)), release: burst(32 + Math.random() * 2, Math.floor(Math.random() * 3)) }
}

/**
 * Software debouncing: a new level only counts once the raw signal has held
 * it for `hold` ms. Returns the instants at which the accepted state toggles
 * (it starts high, so even entries are presses).
 */
function debounce(edges: number[], hold: number): number[] {
  const out: number[] = []
  let raw = 1
  let state = 1
  edges.forEach((e, k) => {
    raw = 1 - raw
    const next = edges[k + 1] ?? Number.POSITIVE_INFINITY
    if (raw !== state && next - e >= hold) {
      state = raw
      out.push(e + hold)
    }
  })
  return out
}

/** Staircase points for a signal that starts high and toggles at each edge. */
function staircase(edges: number[], high: number): [number, number][] {
  const pts: [number, number][] = [[0, high]]
  let level = 1
  for (const e of edges) {
    if (e > T_MAX) break
    level = 1 - level
    pts.push([e, level * high])
  }
  pts.push([T_MAX, level * high])
  return pts
}

/**
 * One press of a real push button: the raw pin signal bounces for a few
 * milliseconds, and the MCU counts every falling edge unless the firmware
 * waits for the level to settle. Drag the debounce time to see the count.
 */
export function DebounceLab() {
  const [bounce, setBounce] = React.useState<Bounce>(FIRST)
  const [hold, setHold] = React.useState(10)

  const edges = [...bounce.press, ...bounce.release]
  const clean = debounce(edges, hold)
  const rawFalls = edges.length / 2
  const count = Math.ceil(clean.length / 2)
  /** How long the contact really stayed closed between the two bursts. */
  const held = bounce.release[0] - bounce.press[bounce.press.length - 1]
  const falls = clean.filter((_, k) => k % 2 === 0)

  let tone: "good" | "warn" | "bad"
  let note: string
  if (count === 0) {
    tone = "bad"
    note = `El antirrebote de ${hold} ms es más largo que esta pulsación (unos ${fixed(held, 1)} ms) y no la detectó. Una persona suele mantener apretado más de 100 ms, así que 10–20 ms de antirrebote no se pierden ninguna.`
  } else if (count === 1) {
    tone = "good"
    note = `El nivel tiene que mantenerse ${hold} ms para contar. Cada rebote dura menos y se ignora: cuenta 1 sola pulsación. El costo es reaccionar ${hold} ms más tarde, algo que nadie nota.`
  } else if (hold === 0) {
    tone = "warn"
    note = `Sin antirrebote: cada flanco descendente cuenta como una pulsación. Apretaste una vez y el microcontrolador contó ${count}.`
  } else {
    tone = "warn"
    note = `${hold} ms no alcanzan: algunos rebotes duran más y cuentan como pulsaciones nuevas: ${count} en total.`
  }

  return (
    <Lab
      title="Rebote del pulsador y antirrebote"
      hint="El pulsador tiene pull-up: suelto es nivel alto, apretado es nivel bajo. Apretalo una vez y después mové el tiempo de antirrebote."
      onReset={() => {
        setBounce(FIRST)
        setHold(10)
      }}
    >
      <LabStage>
        <div className="flex flex-col gap-3">
          <Plot
            height={150}
            x={{ min: 0, max: T_MAX, ticks: TICKS }}
            y={{ min: -0.5, max: 4, label: "Tensión en el pin (V)", ticks: [0, VDD] }}
            series={[{ points: staircase(edges, VDD), label: "Señal cruda: el contacto rebota", color: trace.voltage, step: true }]}
            ariaLabel="Tensión cruda en el pin del pulsador"
          />
          <Plot
            height={170}
            x={{ min: 0, max: T_MAX, label: "tiempo (ms)", ticks: TICKS }}
            y={{ min: -0.25, max: 1.5, label: "Nivel que toma el programa (0 / 1)", ticks: [0, 1] }}
            series={[{ points: staircase(clean, 1), label: "Con antirrebote", color: trace.second, step: true }]}
            markers={falls.filter((x) => x <= T_MAX).map((x) => ({ x, y: 0.5, color: trace.power }))}
            ariaLabel="Nivel que toma el programa después del antirrebote"
          />
          <p className="text-caption text-muted-foreground">Los puntos marcan dónde el microcontrolador registró una pulsación. Para ver los rebotes, esta vez se mantuvo apretado menos de 30 ms.</p>
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="Pulsador">
          <Button onClick={() => setBounce(randomBounce())}>Apretar el pulsador</Button>
        </ControlField>
        <SliderField label="Tiempo de antirrebote" value={hold} onChange={setHold} min={0} max={30} step={0.5} unit="ms" color={trace.second} />
      </LabControls>
      <LabReadouts>
        <Readout label="Flancos descendentes de la señal cruda" value={`${rawFalls}`} color={trace.voltage} />
        <Readout label="el contacto cerró estable" value={`${fixed(held, 1)} ms`} />
        <Readout label="El microcontrolador cuenta" value={`${count} pulsaciones`} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
