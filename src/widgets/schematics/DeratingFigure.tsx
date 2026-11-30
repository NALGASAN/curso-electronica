import { Plot, trace } from "@/lab"

/*
 * Static figure: how much heat the teaching LDO (OW1117-3.3, θJA = 90 °C/W) may dissipate
 * at each ambient temperature, P = (TJ − TA) / θJA, for TJ = 125 °C (recommended) and 150 °C (absolute maximum).
 */
const THETA = 90
const allowed = (tjMax: number) => (ta: number) => Math.max(0, (tjMax - ta) / THETA)

export function DeratingFigure() {
  return (
    <Plot
      height={220}
      x={{ min: -40, max: 150, label: "Temperatura ambiente TA (°C)" }}
      y={{ min: 0, max: 2.2, label: "Calor permitido (W)" }}
      series={[
        { fn: allowed(125), label: "Juntura ≤ 125 °C (recomendada)", color: trace.power },
        { fn: allowed(150), label: "Juntura ≤ 150 °C (máximo)", color: trace.ref, dashed: true },
      ]}
      markers={[{ x: 40, y: allowed(125)(40), label: "A 40 °C, unos 0.94 W", color: trace.power }]}
      ariaLabel="Curva de reducción: cuanto más temperatura ambiente, menos calor permite el regulador; con juntura recomendada de 125 °C, unos 1.1 W a 25 °C y 0 a 125 °C"
    />
  )
}
