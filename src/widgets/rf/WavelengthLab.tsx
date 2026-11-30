import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, PlayButton, Readout, SliderField, TAU, Tex, formatSI, trace, usePlayback, useTime } from "@/lab"
import { C0, Canvas, formatLength } from "./kit"

const F_MIN = 1e5
const F_MAX = 1e11
const DECADES = 6

const LICENSED = catVar("purple")
const FREE = catVar("teal")

interface Band {
  id: string
  /** Text on the quick-jump button; bands without one are only found by dragging. */
  chip?: string
  /** 0: licensed services (upper row). 1: licence-free bands (lower row). */
  row: 0 | 1
  /** [low, high] in Hz. A service may own several pieces. */
  ranges: [number, number][]
  /** Where the button lands. */
  jump: number
  note: string
}

/* Allocations differ by country; these are the commonly quoted edges. */
const BANDS: Band[] = [
  {
    id: "mw",
    chip: "AM",
    row: 0,
    ranges: [[526.5e3, 1606.5e3]],
    jump: 1e6,
    note: "Radio AM (530–1700 kHz en América): la de onda media. Longitud de onda de cientos de metros: rodea lomas pegada al suelo, y de noche la ionosfera la refleja a miles de kilómetros.",
  },
  {
    id: "nfc",
    chip: "NFC",
    row: 1,
    ranges: [[13.553e6, 13.567e6]],
    jump: 13.56e6,
    note: "13.56 MHz: NFC, tarjetas SUBE y de acceso. La longitud de onda es de 22 m, pero se lee a pocos centímetros: funciona por acople magnético entre dos bobinas, no por onda irradiada.",
  },
  {
    id: "fm",
    chip: "FM",
    row: 0,
    ranges: [[87.5e6, 108e6]],
    jump: 98e6,
    note: "Radio FM (87.5–108 MHz): longitud de onda de unos 3 m, llega más o menos hasta donde se ve; por eso cada ciudad tiene su torre.",
  },
  {
    id: "433",
    chip: "433 MHz",
    row: 1,
    ranges: [[433.05e6, 434.79e6]],
    jump: 433.92e6,
    note: "Banda libre de 433 MHz (433.05–434.79 MHz): llaves de auto, enchufes con control, timbres inalámbricos. Buena difracción, pero toda la banda mide 1.74 MHz y no da para velocidad.",
  },
  {
    id: "868",
    chip: "868 MHz",
    row: 1,
    ranges: [[863e6, 870e6]],
    jump: 868e6,
    note: "868 MHz (863–870 MHz): banda libre en Europa, para LoRa y lectura de medidores. En China, LoRa usa más 470–510 MHz.",
  },
  {
    id: "915",
    chip: "915 MHz",
    row: 1,
    ranges: [[902e6, 928e6]],
    jump: 915e6,
    note: "915 MHz (902–928 MHz): banda libre en América, incluida Argentina; la usan LoRa y Z-Wave. En Europa y China ese tramo tiene otro uso.",
  },
  {
    id: "gnss",
    chip: "GPS L1",
    row: 0,
    ranges: [[1559e6, 1610e6]],
    jump: 1575.42e6,
    note: "Navegación satelital L1 (1575.42 MHz): centro de GPS L1, Galileo E1 y BeiDou B1C. El satélite está a veinte mil kilómetros y la señal llega por debajo del ruido: se rescata con espectro ensanchado.",
  },
  {
    id: "cell",
    chip: "Celular",
    row: 0,
    ranges: [
      [703e6, 960e6],
      [1710e6, 2200e6],
      [2300e6, 2400e6],
      [2496e6, 2690e6],
      [3300e6, 4200e6],
      [4400e6, 5000e6],
    ],
    jump: 1.8e9,
    note: "Telefonía celular (2G–5G): cada país asigna distinto, sobre todo 700–960 MHz, 1.7–2.7 GHz y 3.3–5 GHz. El operador compra la licencia y la usa en exclusiva.",
  },
  {
    id: "2g4",
    chip: "2.4 GHz",
    row: 1,
    ranges: [[2400e6, 2483.5e6]],
    jump: 2.45e9,
    note: "Banda libre de 2.4 GHz (2400–2483.5 MHz): igual en todo el mundo. Wi-Fi, Bluetooth, Zigbee, mouses inalámbricos y el microondas, todos apretados en 83.5 MHz.",
  },
  {
    id: "wifi5",
    chip: "5 GHz Wi-Fi",
    row: 1,
    ranges: [[5150e6, 5850e6]],
    jump: 5.5e9,
    note: "Wi-Fi de 5 GHz (5150–5850 MHz, con tramos distintos por país): varias veces el ancho de banda de 2.4 GHz, más rápida y limpia, pero atraviesa peor las paredes.",
  },
  {
    id: "mmw",
    chip: "5G mmWave",
    row: 0,
    ranges: [[24.25e9, 29.5e9]],
    jump: 28e9,
    note: "5G en ondas milimétricas (alrededor de 24.25–29.5 GHz): un solo canal mide cientos de MHz y la velocidad es altísima, pero una pared o un árbol la cortan.",
  },
  {
    id: "60g",
    row: 1,
    ranges: [[57e9, 66e9]],
    jump: 60e9,
    note: "Banda libre de 60 GHz (57–66 GHz): WiGig y radares de gestos y presencia. El oxígeno absorbe esta frecuencia y no atraviesa paredes: se usa dentro de una habitación.",
  },
  {
    id: "radar",
    row: 0,
    ranges: [[76e9, 81e9]],
    jump: 77e9,
    note: "Radar automotor (76–81 GHz): longitud de onda menor a 4 mm; una fila entera de antenas entra en el encapsulado del chip.",
  },
]

/* ITU band names. Each runs from the previous `to` up to its own. */
const ITU = [
  { to: 3e5, code: "LF", name: "LF (onda larga)", note: "Baja frecuencia (onda larga): longitudes de onda de kilómetros, viaja miles de kilómetros pegada al suelo; se usa para navegación y señales horarias. Casi no tiene ancho de banda para datos." },
  { to: 3e6, code: "MF", name: "MF (onda media)", note: "Frecuencia media: además de la radio AM, comunicaciones marítimas y radioaficionados. Longitudes de onda de cientos de metros: la antena es una torre o un cable largo." },
  { to: 3e7, code: "HF", name: "HF (onda corta)", note: "Alta frecuencia (onda corta): la ionosfera la devuelve a tierra y salta miles de kilómetros. Radio de onda corta, comunicaciones oceánicas, radioaficionados." },
  { to: 3e8, code: "VHF", name: "VHF", note: "VHF: handies, aviación, radio FM. La ionosfera ya no refleja: llega básicamente hasta el horizonte visual." },
  { to: 3e9, code: "UHF", name: "UHF", note: "UHF: televisión, handies, celulares, Wi-Fi, Bluetooth. Antenas de centímetros a decenas de centímetros, atraviesa y rodea razonablemente; es el tramo más saturado." },
  { to: 3e10, code: "SHF", name: "SHF", note: "SHF (ondas centimétricas): TV satelital, radar, enlaces de microondas. Mucho ancho de banda, pero va casi en línea recta y le molestan los obstáculos." },
  { to: Infinity, code: "EHF", name: "EHF (milimétricas)", note: "EHF (ondas milimétricas): ancho de banda enorme, pero la lluvia, las paredes y hasta las hojas la debilitan; solo para distancias cortas o haces bien apuntados." },
]
const ITU_EDGES = [F_MIN, 3e5, 3e6, 3e7, 3e8, 3e9, 3e10, F_MAX]

/** One slider step is 1.4%, so a band narrower than that is still "hit" when the frequency lands right beside it. */
const NEAR = 1.015

function findBand(f: number): { band: Band; inside: boolean } | undefined {
  const order = [...BANDS.filter((b) => b.row === 1), ...BANDS.filter((b) => b.row === 0)]
  const inside = order.find((b) => b.ranges.some(([lo, hi]) => f >= lo && f <= hi))
  if (inside) return { band: inside, inside: true }
  const near = order.find((b) => b.ranges.some(([lo, hi]) => f >= lo / NEAR && f <= hi * NEAR))
  return near ? { band: near, inside: false } : undefined
}

/** What a quarter-wave antenna of this size looks like in practice. */
function antennaSize(quarter: number): string {
  if (quarter >= 100) return "Torre de cien metros"
  if (quarter >= 10) return "Torre de decenas de metros"
  if (quarter >= 1) return "Antena telescópica de metros"
  if (quarter >= 0.1) return "Una varilla"
  if (quarter >= 0.01) return "Se dibuja en la placa"
  if (quarter >= 0.001) return "Varias en una uña"
  return "Dentro del chip"
}

const TICKS = ["100 kHz", "1 MHz", "10 MHz", "100 MHz", "1 GHz", "10 GHz", "100 GHz"]

/** The radio spectrum on a log axis: who lives where, and a cursor at the current frequency. */
function SpectrumStrip({ f, activeId }: { f: number; activeId?: string }) {
  const ituIndex = ITU.findIndex((b) => f < b.to)
  return (
    <Canvas height={78} label="Espectro de radio de 100 kHz a 100 GHz: arriba, servicios con licencia; abajo, bandas libres; la línea vertical es la frecuencia actual">
      {(w) => {
        const x0 = 16
        const pw = w - 32
        const fx = (hz: number) => x0 + (Math.log10(hz / F_MIN) / DECADES) * pw
        const sparse = pw < 420
        const cx = fx(f)
        return (
          <>
            {/* ITU band names */}
            {ITU.map((b, i) => (
              <Label key={b.code} x={(fx(ITU_EDGES[i]) + fx(ITU_EDGES[i + 1])) / 2} y={13} size={12} weight={i === ituIndex ? 600 : 400} color={i === ituIndex ? "var(--foreground)" : "var(--faint-foreground)"}>
                {b.code}
              </Label>
            ))}
            {ITU_EDGES.slice(1, -1).map((edge) => (
              <line key={edge} x1={fx(edge)} x2={fx(edge)} y1={3} y2={56} stroke="var(--border)" strokeWidth={1} />
            ))}
            {/* the two rows */}
            <rect x={x0} y={20} width={pw} height={14} rx={2} fill="var(--muted)" stroke="none" />
            <rect x={x0} y={38} width={pw} height={14} rx={2} fill="var(--muted)" stroke="none" />
            {BANDS.flatMap((b) =>
              b.ranges.map(([lo, hi], i) => {
                const width = Math.max(3, fx(hi) - fx(lo))
                return (
                  <rect
                    key={`${b.id}${i}`}
                    x={(fx(lo) + fx(hi)) / 2 - width / 2}
                    y={b.row === 0 ? 20 : 38}
                    width={width}
                    height={14}
                    rx={1.5}
                    fill={b.row === 0 ? LICENSED : FREE}
                    opacity={b.id === activeId ? 1 : 0.4}
                    stroke="none"
                  />
                )
              }),
            )}
            {/* frequency axis */}
            <line x1={x0} x2={x0 + pw} y1={56} y2={56} stroke="var(--input)" strokeWidth={1} />
            {TICKS.map((text, i) => {
              const x = x0 + (pw * i) / DECADES
              const labelled = !sparse || i % 2 === 0
              return (
                <g key={text}>
                  <line x1={x} x2={x} y1={56} y2={labelled ? 61 : 59} stroke="var(--input)" strokeWidth={1} />
                  {labelled && (
                    <Label x={i === 0 ? x - 6 : i === DECADES ? x + 6 : x} y={74} size={12} anchor={i === 0 ? "start" : i === DECADES ? "end" : "middle"} color="var(--faint-foreground)">
                      {text}
                    </Label>
                  )}
                </g>
              )
            })}
            {/* cursor */}
            <line x1={cx} x2={cx} y1={18} y2={56} strokeWidth={1.5} />
            <path d={`M${cx - 4} 16H${cx + 4}L${cx} 22Z`} fill="currentColor" strokeWidth={1} />
          </>
        )
      }}
    </Canvas>
  )
}

/** A sine wave drifting to the right over a ruler. The ruler re-ranges by decades so 1–10 wavelengths are always on screen. */
function TravellingWave({ wavelength, playing }: { wavelength: number; playing: boolean }) {
  const t = useTime(playing)
  const span = 10 ** Math.ceil(Math.log10(wavelength))
  const cycles = span / wavelength
  return (
    <Canvas height={104} label={`Onda electromagnética viajando a la derecha, longitud de onda ${formatLength(wavelength)}, ancho de la imagen ${formatLength(span)}`}>
      {(w) => {
        const x0 = 16
        const pw = w - 32
        const lpx = pw / cycles
        const shift = t * 0.12 * pw
        const n = 240
        let d = ""
        for (let i = 0; i <= n; i++) {
          const x = (pw * i) / n
          const y = 52 - 18 * Math.sin((TAU * (x - shift)) / lpx)
          d += `${i ? "L" : "M"}${(x0 + x).toFixed(1)} ${y.toFixed(1)}`
        }
        return (
          <>
            <Label x={x0} y={12} anchor="start" size={12} muted>
              Una longitud de onda λ = {formatLength(wavelength)}
            </Label>
            <path d={`M${x0} 22H${x0 + lpx}M${x0} 18V26M${x0 + lpx} 18V26`} stroke="var(--muted-foreground)" strokeWidth={1.25} />
            <line x1={x0} x2={x0 + pw} y1={52} y2={52} stroke="var(--border)" strokeWidth={1} />
            <path d={d} stroke={trace.voltage} strokeWidth={2} />
            {/* ruler */}
            <line x1={x0} x2={x0 + pw} y1={82} y2={82} stroke="var(--input)" strokeWidth={1} />
            {Array.from({ length: 11 }, (_, i) => {
              const x = x0 + (pw * i) / 10
              return <line key={i} x1={x} x2={x} y1={82} y2={i % 5 === 0 ? 88 : 85} stroke="var(--input)" strokeWidth={1} />
            })}
            <Label x={x0} y={101} anchor="start" size={12} color="var(--faint-foreground)">
              0
            </Label>
            <Label x={x0 + pw / 2} y={101} size={12} color="var(--faint-foreground)">
              {formatLength(span / 2)}
            </Label>
            <Label x={x0 + pw} y={101} anchor="end" size={12} color="var(--faint-foreground)">
              {formatLength(span)}
            </Label>
          </>
        )
      }}
    </Canvas>
  )
}

/** Frequency → wavelength → antenna size, on a map of who uses which part of the spectrum. */
export function WavelengthLab() {
  const [f, setF] = React.useState(2.45e9)
  const playback = usePlayback()
  const wavelength = C0 / f
  const hit = findBand(f)
  const itu = ITU.find((b) => f < b.to) ?? ITU[ITU.length - 1]
  return (
    <Lab title="Frecuencia, longitud de onda y espectro" hint="Mové la frecuencia o tocá una banda común: mirá cómo cambia la longitud de onda y quién ocupa esa frecuencia." actions={<PlayButton playback={playback} />} onReset={() => setF(2.45e9)}>
      <LabStage>
        <div className="flex flex-col gap-4">
          <TravellingWave wavelength={wavelength} playing={playback.playing} />
          <div>
            <SpectrumStrip f={f} activeId={hit?.band.id} />
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: LICENSED }} />
                Arriba: servicios con licencia
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: FREE }} />
                Abajo: bandas libres
              </span>
            </div>
          </div>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="Frecuencia f" value={f} onChange={setF} min={F_MIN} max={F_MAX} log format={(v) => formatSI(v, "Hz", 6)} />
        <ControlField label="Ir a una banda común">
          {BANDS.filter((b) => b.chip).map((b) => (
            <Button key={b.id} size="sm" aria-pressed={hit?.band.id === b.id && hit.inside} className={hit?.band.id === b.id ? "border-foreground" : undefined} onClick={() => setF(b.jump)}>
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: b.row === 0 ? LICENSED : FREE }} />
              {b.chip}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label={<>Longitud de onda <Tex>{String.raw`\lambda = c/f`}</Tex></>} value={formatLength(wavelength)} color={trace.voltage} />
        <Readout label={<><Tex>{String.raw`\lambda/4`}</Tex> Antena</>} value={formatLength(wavelength / 4)} sub={antennaSize(wavelength / 4)} />
        <Readout label={<Tex>{String.raw`\lambda/10`}</Tex>} value={formatLength(wavelength / 10)} sub="Más largo que esto, se trata como RF" />
        <Readout label="Banda" value={itu.code} sub={itu.name} />
      </LabReadouts>
      <LabNote>{hit ? `${hit.inside ? "" : "La frecuencia actual está justo al lado de este tramo. "}${hit.band.note}` : itu.note}</LabNote>
    </Lab>
  )
}
