import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, TAU, Tex, clamp, formatSI, sig, trace } from "@/lab"

const VREF = 3.3
/** The input: a sine centred in the ADC's range, 0.15 V … 3.15 V. */
const OFFSET = 1.65
const AMPLITUDE = 1.5
/** Time on screen, seconds. Fixed, so a faster signal simply shows more cycles. */
const SPAN = 0.01

const INITIAL = { bits: 4, fs: 4000, fin: 300 }

/**
 * Sampling and quantising a sine: the sample rate sets how wide the steps are,
 * the resolution how tall. Push the input past half the sample rate and the
 * samples trace out a slower sine that was never there.
 */
export function AdcLab() {
  const [bits, setBits] = React.useState(INITIAL.bits)
  const [fs, setFs] = React.useState(INITIAL.fs)
  const [fin, setFin] = React.useState(INITIAL.fin)

  const levels = 2 ** bits
  const lsb = VREF / levels
  // always in millivolts, so 12 bits reads 0.806 mV like the lesson's worked example
  const lsbText = `${sig(lsb * 1000, 3)} mV`
  const nyquist = fs / 2
  const perCycle = fs / fin
  const aliasing = fin >= nyquist
  // the samples of a sine at fin are the same as those of a sine at fin − k·fs
  const fAlias = fin - Math.round(fin / fs) * fs

  const model = React.useMemo(() => {
    const vin = (t: number) => OFFSET + AMPLITUDE * Math.sin(TAU * fin * t)
    const quantise = (v: number) => clamp(Math.round(v / lsb), 0, levels - 1) * lsb
    const ms = (t: number) => t * 1000
    const input: [number, number][] = Array.from({ length: 801 }, (_, i) => {
      const t = (SPAN * i) / 800
      return [ms(t), vin(t)]
    })
    const count = Math.floor(SPAN * fs + 1e-9)
    const instants = Array.from({ length: count + 1 }, (_, n) => n / fs)
    // sample and hold: each reading stays until the next sample
    const held: [number, number][] = instants.map((t) => [ms(t), quantise(vin(t))])
    held.push([ms(SPAN), held[held.length - 1][1]])
    const dots = instants.length <= 21 ? instants.map((t) => ({ x: ms(t), y: vin(t), color: trace.second })) : []
    const alias: [number, number][] = Array.from({ length: 201 }, (_, i) => {
      const t = (SPAN * i) / 200
      return [ms(t), OFFSET + AMPLITUDE * Math.sin(TAU * fAlias * t)]
    })
    return { input, held, dots, alias }
  }, [fin, fs, lsb, levels, fAlias])

  // with few bits, draw every level the ADC can report
  const rungs = bits <= 4 ? Array.from({ length: levels - 1 }, (_, k) => ({ y: (k + 1) * lsb, color: "var(--border)" })) : []

  return (
    <Lab
      title="Muestreo y cuantización"
      hint="La línea fina es la entrada analógica real; la escalera es lo que lee el ADC. Bajá los bits y la frecuencia de muestreo, y después llevá la entrada por encima de la mitad de la frecuencia de muestreo."
      onReset={() => {
        setBits(INITIAL.bits)
        setFs(INITIAL.fs)
        setFin(INITIAL.fin)
      }}
    >
      <LabStage>
        <Plot
          height={260}
          x={{ min: 0, max: SPAN * 1000, label: "tiempo (ms)" }}
          y={{ min: 0, max: VREF, label: "Tensión (V)", ticks: [0, 1, 2, 3] }}
          series={[
            { points: model.input, label: "Entrada analógica", color: trace.voltage, width: 1.25 },
            { points: model.held, label: `Lectura del ADC (${bits} bits)`, color: trace.second, step: true },
            ...(aliasing ? [{ points: model.alias, label: "Lo que parecen las muestras unidas (aliasing)", color: trace.third, dashed: true }] : []),
          ]}
          markers={model.dots}
          lines={rungs}
          ariaLabel="Senoidal de entrada analógica y la escalera que resulta del muestreo, retención y cuantización del ADC"
        />
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="Resolución" value={bits} onChange={(v) => setBits(Math.round(v))} min={2} max={12} step={1} format={(v) => `${v} bits`} />
        <SliderField label="Frecuencia de muestreo" value={fs} onChange={setFs} min={500} max={20000} log unit="Hz" color={trace.second} />
        <SliderField label="Frecuencia de la señal de entrada" value={fin} onChange={setFin} min={100} max={3000} log unit="Hz" color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="Escalones" value={levels} sub={`2 a la ${bits}`} />
        <Readout label="Cada escalón (LSB)" value={lsbText} sub={<Tex>{String.raw`${VREF}\,\mathrm{V} / ${levels}`}</Tex>} />
        <Readout label="Frecuencia de Nyquist" value={formatSI(nyquist, "Hz")} sub="mitad de la frecuencia de muestreo" />
        <Readout label="Muestras por período" value={`${sig(perCycle, 3)} muestras`} />
      </LabReadouts>
      <LabNote tone={aliasing ? "bad" : perCycle < 5 ? "warn" : "neutral"}>
        {aliasing
          ? Math.abs(fAlias) < 1e-9
            ? `La entrada, ${formatSI(fin, "Hz")}, es justo un múltiplo de la frecuencia de muestreo: siempre se muestrea en el mismo punto de la onda y las lecturas forman una recta, como si fuera continua. Es el caso más extremo de aliasing.`
            : `La entrada, ${formatSI(fin, "Hz")}, no está por debajo de la frecuencia de Nyquist, ${formatSI(nyquist, "Hz")}: las muestras unidas parecen una señal de ${formatSI(Math.abs(fAlias), "Hz")} (línea punteada). Eso es aliasing, y después de muestrear ya no se puede distinguir lo real de lo falso.`
          : perCycle < 5
            ? `Solo ${sig(perCycle, 2)} muestras por período: la frecuencia todavía se reconoce, pero la forma ya se deformó. En la práctica, la frecuencia de muestreo suele ser de 5 a 10 veces la máxima de la señal.`
            : `${sig(perCycle, 3)} muestras por período, con escalones de ${lsbText}. La frecuencia de muestreo define qué tan angostos son los escalones; los bits, qué tan bajos.`}
      </LabNote>
    </Lab>
  )
}
