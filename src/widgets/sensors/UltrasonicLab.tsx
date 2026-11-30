import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Label, PlayButton, Plot, Readout, Schematic, SliderField, Tex, clamp, fixed, trace, usePlayback, useTime, useWidth } from "@/lab"

/** Right edge of the scene, in cm. The module is rated for 2…400 cm. */
const MAX_CM = 450
const RANGE_MIN = 2
const RANGE_MAX = 400
/** Speed of sound the firmware assumes (20 °C). */
const V_ASSUMED = 343
/** Time axis of the timing plot, ms. */
const AXIS_MS = 40
/** When the trigger fires on that axis, ms. */
const T_FIRE = 1
/** The burst: 8 cycles of 40 kHz = 0.2 ms. */
const BURST = 0.2
/** With no echo the module holds Echo high for about this long, ms. */
const TIMEOUT = 38
/** Slow motion: this many real milliseconds pass per second on screen. */
const MS_PER_SECOND = 5

// rows of the timing plot, as [low, high] on its y axis
const TRIG = [3.7, 4.7] as const
const SOUND = [2, 3] as const
const ECHO = [0.3, 1.3] as const

const SOUND_COLOR = trace.third
const ECHO_COLOR = trace.second

/**
 * HC-SR04 in slow motion: a burst flies to the obstacle and back, and the Echo
 * pin stays high for exactly that round trip. Distance = speed of sound × time ÷ 2.
 */
export function UltrasonicLab() {
  const [dist, setDist] = React.useState(100)
  const [airTemp, setAirTemp] = React.useState(20)
  const playback = usePlayback()
  const t = useTime(playback.playing)
  const [ref, measuredWidth] = useWidth<HTMLDivElement>(640)

  // physics
  const vSound = 331 + 0.6 * airTemp // m/s
  const tEcho = ((2 * dist) / 100 / vSound) * 1000 // round trip, ms
  const blind = dist < RANGE_MIN
  const tooFar = dist > RANGE_MAX
  const echoHigh = tooFar ? TIMEOUT : tEcho
  const computed = ((echoHigh / 1000) * V_ASSUMED * 100) / 2 // cm, what the firmware works out
  const error = computed - dist

  // animation clock on the plot's time axis
  const period = clamp(T_FIRE + BURST + echoHigh + 4, 10, AXIS_MS)
  const now = (t * MS_PER_SECOND) % period
  const travelled = vSound * 0.1 * (now - T_FIRE) // cm since the burst left
  const phase = travelled < 0 ? "idle" : travelled <= dist ? "out" : travelled <= 2 * dist ? "back" : "idle"
  const soundAt = phase === "out" ? travelled : 2 * dist - travelled

  // scene geometry (1 unit = 1 px, as wide as the widget)
  const W = Math.max(260, measuredWidth)
  const H = 104
  const X0 = 40
  const X1 = W - 14
  const CY = 50
  const px = (cm: number) => X0 + (cm / MAX_CM) * (X1 - X0)
  const wallX = px(dist)
  const labelLeft = wallX > W - 120

  const arcs: React.ReactNode[] = []
  if (phase !== "idle") {
    const dir = phase === "out" ? 1 : -1
    const strength = phase === "out" ? 1 : tooFar ? 0.25 : 0.7
    for (let j = 0; j < 3; j++) {
      const xa = px(soundAt) - dir * j * 7
      if (xa < X0 + 4 || xa > wallX - 2) continue
      const h = 16 - j * 4
      arcs.push(
        <path
          key={j}
          d={`M${(xa - dir * 3).toFixed(1)} ${CY - h}Q${(xa + dir * 6).toFixed(1)} ${CY} ${(xa - dir * 3).toFixed(1)} ${CY + h}`}
          stroke={SOUND_COLOR}
          strokeWidth={2}
          opacity={(1 - j * 0.28) * strength}
        />,
      )
    }
  }
  const sending = now >= T_FIRE && now < T_FIRE + 1.5
  const hearing = !blind && !tooFar && now >= T_FIRE + tEcho && now < T_FIRE + tEcho + 1.5

  // timing plot
  const echoStrength = tooFar ? 0.06 : 0.25 + 0.65 * (50 / (dist + 50))
  const tReturn = T_FIRE + tEcho
  const soundPts: [number, number][] =
    tEcho < BURST
      ? [
          [0, SOUND[0]],
          [T_FIRE, SOUND[1]],
          [tReturn + BURST, SOUND[0]],
          [AXIS_MS, SOUND[0]],
        ]
      : [
          [0, SOUND[0]],
          [T_FIRE, SOUND[1]],
          [T_FIRE + BURST, SOUND[0]],
          [tReturn, SOUND[0] + echoStrength],
          [tReturn + BURST, SOUND[0]],
          [AXIS_MS, SOUND[0]],
        ]
  const echoPts: [number, number][] = [
    [0, ECHO[0]],
    [T_FIRE + BURST, ECHO[1]],
    [T_FIRE + BURST + echoHigh, ECHO[0]],
    [AXIS_MS, ECHO[0]],
  ]
  const trigPts: [number, number][] = [
    [0, TRIG[0]],
    [T_FIRE, TRIG[1]],
    [T_FIRE + 0.01, TRIG[0]],
    [AXIS_MS, TRIG[0]],
  ]

  const tempOff = Math.abs(error) / dist > 0.015
  const tone = blind || tooFar ? "bad" : tempOff ? "warn" : "neutral"
  const note = blind
    ? `Menos de 2 cm: el eco vuelve en ${fixed(tEcho * 1000, 0)} μs, pero los 8 pulsos del emisor suenan 200 μs y la vibración residual sigue; el receptor no distingue el eco. Es la zona ciega.`
    : tooFar
      ? "Más de 4 m: el eco es muy débil, el módulo no lo recibe y Echo queda en alto hasta vencer a unos 38 ms. El programa tiene que tomar ese pulso largo como «sin medición», no como 6.5 m."
      : tempOff
        ? `A ${fixed(airTemp, 0)} °C el sonido va a ${fixed(vSound, 0)} m/s, pero el programa usa 343 m/s y da ${fixed(Math.abs(error), 1)} cm ${error > 0 ? "de más" : "de menos"}. Para exactitud, medí la temperatura del aire y corregí la velocidad del sonido.`
        : (
          <>
            El sonido va y vuelve, {2 * dist} cm en total, en {fixed(tEcho, 2)} ms. Distancia{" "}
            <Tex>{String.raw`= \frac{343\,\mathrm{m/s} \times ${fixed(tEcho, 2)}\,\mathrm{ms}}{2} = ${fixed(computed, 1)}\,\mathrm{cm}`}</Tex>.
          </>
        )

  return (
    <Lab
      title="Banco de ultrasonido"
      hint="Mové la distancia y mirá cómo se ensancha el pulso de Echo. La animación va 200 veces más lenta; probá acercar el obstáculo a menos de 2 cm o alejarlo más de 4 m."
      actions={<PlayButton playback={playback} />}
      onReset={() => {
        setDist(100)
        setAirTemp(20)
      }}
    >
      <LabStage>
        <div ref={ref} className="w-full min-w-0">
          {/*
            Scene (W × 104, W follows the widget's width). Module body x 10…40, y 22…78,
            transducers at (25, 36) and (25, 64); sound travels along y = 50 from x = 40;
            obstacle at px(dist), y 14…80; ruler on y = 86 with labels on y = 100.
          */}
          <Schematic width={W} height={H} minScale={0.5} label="El módulo ultrasónico manda un tren de pulsos al obstáculo y recibe el eco">
            <path d={`M${X0} ${CY}H${wallX.toFixed(1)}`} stroke="var(--border)" strokeDasharray="4 4" />
            {/* ruler */}
            <path d={`M${X0} 86H${X1}`} stroke="var(--input)" strokeWidth={1} />
            {[0, 100, 200, 300, 400].map((cm) => (
              <g key={cm}>
                <path d={`M${px(cm).toFixed(1)} 83V89`} stroke="var(--input)" strokeWidth={1} />
                <Label x={px(cm)} y={101} size={12} muted>
                  {cm === 0 ? "0" : `${cm / 100} m`}
                </Label>
              </g>
            ))}
            {/* module */}
            <rect x={10} y={22} width={30} height={56} rx={3} fill="var(--background)" />
            <circle cx={25} cy={36} r={9} fill={sending ? SOUND_COLOR : "var(--background)"} fillOpacity={sending ? 0.35 : 1} />
            <circle cx={25} cy={64} r={9} fill={hearing ? SOUND_COLOR : "var(--background)"} fillOpacity={hearing ? 0.35 : 1} />
            <Label x={25} y={40.5} size={12}>
              T
            </Label>
            <Label x={25} y={68.5} size={12}>
              R
            </Label>
            {arcs}
            {/* obstacle */}
            <rect x={wallX} y={14} width={5} height={66} fill="currentColor" stroke="none" />
            <Label x={labelLeft ? wallX - 8 : wallX + 12} y={26} anchor={labelLeft ? "end" : "start"}>
              Obstáculo {dist} cm
            </Label>
          </Schematic>
        </div>
        <Plot
          className="mt-3"
          height={200}
          hover={false}
          ariaLabel="Señales Trig, ultrasonido y Echo en el tiempo"
          x={{ min: 0, max: AXIS_MS, label: "Tiempo (ms)" }}
          y={{ min: 0, max: 5, ticks: [ECHO[0], SOUND[0], TRIG[0]], format: (v) => (v > 3 ? "Trig" : v > 1.5 ? "Sonido" : "Echo") }}
          series={[
            { points: trigPts, step: true, label: "Trig: pulso de disparo de 10 μs", color: trace.voltage },
            { points: soundPts, step: true, label: "Sonido: emisión y eco", color: SOUND_COLOR },
            { points: echoPts, step: true, label: `Echo: alto ${tooFar ? "≈ 38" : fixed(tEcho, 2)} ms`, color: ECHO_COLOR },
          ]}
          lines={[{ x: now, color: "var(--foreground)" }]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="Distancia al obstáculo" value={dist} onChange={setDist} min={1} max={MAX_CM} step={1} format={(v) => `${v} cm`} />
        <SliderField label="Temperatura del aire" value={airTemp} onChange={setAirTemp} min={-10} max={40} step={1} format={(v) => `${fixed(v, 0)} °C`} />
      </LabControls>
      <LabReadouts>
        <Readout label="Ancho de Echo" value={tooFar ? "≈ 38 ms" : `${fixed(tEcho, 2)} ms`} color={ECHO_COLOR} sub={tooFar ? "Vencido" : "Ida y vuelta del sonido"} />
        <Readout label="Distancia calculada" value={blind ? "No confiable" : tooFar ? "Sin medición" : `${fixed(computed, 1)} cm`} sub="A 343 m/s" />
        <Readout label="Velocidad del sonido" value={`${fixed(vSound, 0)} m/s`} color={SOUND_COLOR} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
