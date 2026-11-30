import * as React from "react"
import { CircleCheck, CircleX, TriangleAlert } from "lucide-react"
import { cn } from "@/lib/utils"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Tex, fixed, formatSI, trace } from "@/lab"

/*
 * A made-up LDO for teaching, "OW1117-3.3". Its numbers are modelled on the
 * AMS1117 class of parts, but it is not a real product.
 */
const SPEC = {
  absVinMax: 15,
  absTjMax: 150,
  recVinMin: 4.75,
  recVinMax: 12,
  recIoutMax: 0.8,
  recTjMax: 125,
  vout: 3.3,
  /** Dropout at 100 mA and 800 mA: typical / maximum. Linear in between, flat outside. */
  dropout: { lowI: 0.1, highI: 0.8, typ: [1.0, 1.1], max: [1.15, 1.3] },
  iqTyp: 0.005,
  iqMax: 0.01,
  ilimMin: 0.9,
  ilimTyp: 1.2,
  thetaJA: 90,
}

type Basis = "max" | "typ"
type Status = "pass" | "warn" | "fail"

function dropoutAt(i: number, basis: Basis) {
  const { lowI, highI, typ, max } = SPEC.dropout
  const [a, b] = basis === "max" ? max : typ
  const t = Math.min(1, Math.max(0, (i - lowI) / (highI - lowI)))
  return a + (b - a) * t
}

function evaluate(vin: number, iout: number, ta: number, basis: Basis) {
  const vdo = dropoutAt(iout, basis)
  const iq = basis === "max" ? SPEC.iqMax : SPEC.iqTyp
  const headroom = vin - SPEC.vout - vdo
  const vout = Math.max(0, Math.min(SPEC.vout, vin - vdo))
  const p = Math.max(0, vin - vout) * iout + vin * iq
  const tj = ta + p * SPEC.thetaJA
  return { vdo, iq, headroom, vout, p, tj }
}

const ROW = "border-t first:border-t-0"

/** Three design conditions against a teaching datasheet: absolute maximum, recommended range, dropout, current and junction temperature. */
export function DatasheetCheckLab() {
  const [vin, setVin] = React.useState(5)
  const [iout, setIout] = React.useState(0.5)
  const [ta, setTa] = React.useState(40)
  const [basis, setBasis] = React.useState<Basis>("max")

  const r = evaluate(vin, iout, ta, basis)
  const worst = evaluate(vin, iout, ta, "max")

  const checks: { title: string; status: Status; detail: React.ReactNode }[] = [
    {
      title: "Entrada ≤ máximo absoluto de 15 V",
      status: vin > SPEC.absVinMax ? "fail" : "pass",
      detail: vin > SPEC.absVinMax ? `La entrada de ${fixed(vin, 1)} V supera el máximo de 15 V: el chip se puede romper en el acto.` : `Entrada de ${fixed(vin, 1)} V, a ${fixed(SPEC.absVinMax - vin, 1)} V del máximo.`,
    },
    {
      title: "Entrada dentro del rango recomendado de 4.75–12 V",
      status: vin < SPEC.recVinMin || vin > SPEC.recVinMax ? "warn" : "pass",
      detail:
        vin > SPEC.recVinMax
          ? "Fuera del rango recomendado: el chip no necesariamente se rompe, pero la hoja no garantiza sus parámetros."
          : vin < SPEC.recVinMin
            ? "Debajo del mínimo recomendado: la hoja no garantiza que la salida se mantenga en 3.3 V."
            : "Dentro del rango recomendado: valen todos los números de la tabla de características.",
    },
    {
      title: `¿Alcanza la caída? (con ${basis === "max" ? "máximo" : "típico"})`,
      status: r.headroom >= 0 ? "pass" : "fail",
      detail:
        r.headroom >= 0
          ? `La entrada está ${fixed(vin - SPEC.vout, 2)} V arriba de 3.3 V; la caída ${basis === "max" ? "en el peor caso" : "típica"} es ${fixed(r.vdo, 2)} V y sobran ${fixed(r.headroom, 2)} V.`
          : `Hacen falta al menos ${fixed(SPEC.vout + r.vdo, 2)} V de entrada; la salida solo llega a unos ${fixed(r.vout, 2)} V.`,
    },
    {
      title: "Corriente de salida ≤ 800 mA recomendados",
      status: iout >= SPEC.ilimMin ? "fail" : iout > SPEC.recIoutMax ? "warn" : "pass",
      detail:
        iout >= SPEC.ilimMin
          ? `${formatSI(iout, "A")} llega al mínimo del límite de corriente, 0.9 A: algunos chips empiezan a limitar y la salida cae. Diseñar con el típico de 1.2 A es jugársela.`
          : iout > SPEC.recIoutMax
            ? `${formatSI(iout, "A")} fuera del rango recomendado, pero todavía debajo del mínimo del límite, 0.9 A.`
            : `${formatSI(iout, "A")}, dentro del rango recomendado.`,
    },
    {
      title: "Juntura ≤ 125 °C recomendados",
      status: r.tj > SPEC.absTjMax ? "fail" : r.tj > SPEC.recTjMax ? "warn" : "pass",
      detail: (
        <>
          <Tex>{String.raw`T_J = ${fixed(ta, 0)}\,{}^{\circ}\mathrm{C} + ${fixed(r.p, 2)}\,\mathrm{W} \times 90\,{}^{\circ}\mathrm{C/W} \approx ${fixed(r.tj, 0)}\,{}^{\circ}\mathrm{C}`}</Tex>.
          {r.tj > SPEC.absTjMax ? "Pasa los 150 °C del máximo absoluto: se activa la protección térmica o hasta se rompe." : r.tj > SPEC.recTjMax ? "Fuera del rango recomendado: se acorta la vida útil y queda muy cerca del límite." : `Margen de ${fixed(SPEC.recTjMax - r.tj, 0)} °C.`}
        </>
      ),
    },
  ]

  const fails = checks.filter((c) => c.status === "fail").length
  const warns = checks.filter((c) => c.status === "warn").length
  const hidden = basis === "typ" && (worst.headroom < 0 || worst.tj > SPEC.recTjMax) && r.headroom >= 0 && r.tj <= SPEC.recTjMax
  const tone = fails ? "bad" : warns || hidden ? "warn" : "good"
  const note = hidden
    ? "Con valores típicos, la caída y la juntura parecen alcanzar. Pero el típico no está garantizado: volvé a «Máximo» y, en las mismas condiciones, no alcanza. Se diseña para el peor caso."
    : fails
      ? `${fails} controles no pasan${warns ? ` y ${warns} requieren atención` : ""}. Este diseño no sirve: bajá la tensión de entrada, reducí la corriente o elegí un regulador más adecuado.`
      : warns
        ? `Nada grave, pero ${warns} controles quedan fuera del rango recomendado. La hoja garantiza el rendimiento solo dentro de ese rango: antes de producir, dejá margen.`
        : basis === "max"
          ? `En el peor caso pasa todo${r.tj > SPEC.recTjMax - 10 ? `, aunque a la juntura le quedan solo ${fixed(SPEC.recTjMax - r.tj, 0)} °C de margen, y en verano dentro del gabinete hace más calor` : ""}.`
          : "Con valores típicos pasa todo. Conviene volver a «Máximo» y revisar."

  return (
    <Lab
      title="Revisar un diseño contra la hoja de datos"
      hint="Mové las condiciones de diseño y los cinco controles de abajo se actualizan. Después cambiá «Diseñar con» a típico y compará."
      onReset={() => {
        setVin(5)
        setIout(0.5)
        setTa(40)
        setBasis("max")
      }}
    >
      <LabStage>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-body font-semibold">Regulador LDO OW1117-3.3</p>
          <p className="text-caption text-muted-foreground">Componente ficticio para la clase; sus parámetros imitan a chips tipo AMS1117</p>
        </div>
        <div className="grid gap-4 text-small @xl:grid-cols-2">
          <SpecTable
            title="Máximos absolutos (si se pasan, se puede romper)"
            head={["Parámetro", "Mín.", "Máx."]}
            rows={[
              ["Tensión de entrada VIN", "", "15 V"],
              ["Juntura TJ", "", "150 °C"],
              ["Temperatura de almacenamiento", "−65 °C", "150 °C"],
            ]}
            cols="minmax(0,1fr) auto auto"
          />
          <SpecTable
            title="Condiciones de operación recomendadas"
            head={["Parámetro", "Mín.", "Máx."]}
            rows={[
              ["Tensión de entrada VIN", "4.75 V", "12 V"],
              ["Corriente de salida IOUT", "0", "800 mA"],
              ["Juntura TJ", "−40 °C", "125 °C"],
            ]}
            cols="minmax(0,1fr) auto auto"
          />
          <SpecTable
            title="Características eléctricas (TJ = 25 °C)"
            head={["Parámetro (condición)", "Mín.", "típica", "Máx."]}
            rows={[
              ["Tensión de salida (10 mA)", "3.267 V", "3.300 V", "3.333 V"],
              ["Caída (100 mA)", "", "1.00 V", "1.15 V"],
              ["Caída (800 mA)", "", "1.10 V", "1.30 V"],
              ["Corriente de reposo", "", "5 mA", "10 mA"],
              ["Límite de corriente", "0.9 A", "1.2 A", ""],
            ]}
            cols="minmax(0,1fr) auto auto auto"
          />
          <SpecTable title="Características térmicas" head={["Parámetro (condición)", "típica"]} rows={[["Resistencia térmica θJA (SOT-223, placa estándar)", "90 °C/W"]]} cols="minmax(0,1fr) auto" />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="Tensión de entrada VIN" value={vin} onChange={setVin} min={3} max={18} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="Corriente de carga IOUT" value={iout} onChange={setIout} min={0} max={1.2} step={0.01} unit="A" color={trace.current} />
        <SliderField label="Temperatura ambiente TA" value={ta} onChange={setTa} min={-40} max={85} step={1} format={(v) => `${fixed(v, 0)} °C`} />
        <ControlField label="Diseñar con">
          <Segmented<Basis>
            aria-label="Diseñar con"
            size="sm"
            value={basis}
            onValueChange={setBasis}
            options={[
              { value: "max", label: "Máximo (peor caso)" },
              { value: "typ", label: "Típico" },
            ]}
          />
        </ControlField>
      </LabControls>
      <ul aria-live="polite" className="px-4 py-1">
        {checks.map((c) => (
          <li key={c.title} className={cn("flex gap-2.5 py-2", ROW)}>
            <StatusIcon status={c.status} />
            <div className="min-w-0 text-small">
              <p className="font-medium">
                {c.title}
                <span className={cn("ml-2 text-caption font-medium", STATUS[c.status].text)}>{STATUS[c.status].label}</span>
              </p>
              <p className="text-muted-foreground">{c.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <LabReadouts>
        <Readout label="Calor del regulador P" value={formatSI(r.p, "W")} color={trace.power} sub={<Tex>{String.raw`(V_{\mathrm{IN}} - V_{\mathrm{OUT}}) \times I_{\mathrm{OUT}} + V_{\mathrm{IN}} \times I_Q`}</Tex>} />
        <Readout label="Juntura TJ" value={`${fixed(r.tj, 0)} °C`} color={trace.power} />
        <Readout label="Margen de caída" value={`${fixed(r.headroom, 2)} V`} sub={`Caída calculada con ${fixed(r.vdo, 2)} V`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}

const STATUS: Record<Status, { label: string; text: string }> = {
  pass: { label: "Pasa", text: "text-success" },
  warn: { label: "Ojo", text: "text-warning" },
  fail: { label: "No pasa", text: "text-destructive" },
}

function StatusIcon({ status }: { status: Status }) {
  const cls = cn("mt-0.5 size-4 shrink-0", STATUS[status].text)
  if (status === "pass") return <CircleCheck aria-hidden className={cls} />
  if (status === "warn") return <TriangleAlert aria-hidden className={cls} />
  return <CircleX aria-hidden className={cls} />
}

/** One block of the datasheet: a title and a small table whose first column wraps. */
function SpecTable({ title, head, rows, cols }: { title: string; head: string[]; rows: string[][]; cols: string }) {
  return (
    <section className="min-w-0">
      <p className="mb-1 text-caption font-medium text-muted-foreground">{title}</p>
      <div className="grid gap-x-3 rounded-md border bg-background px-2.5 py-1" style={{ gridTemplateColumns: cols }}>
        {head.map((h, i) => (
          <span key={`h${i}`} className={cn("py-1 text-caption text-faint-foreground", i > 0 && "text-right")}>
            {h}
          </span>
        ))}
        {rows.flatMap((row, ri) =>
          row.map((cell, ci) => (
            <span key={`${ri}-${ci}`} className={cn("tabular border-t py-1", ci > 0 && "text-right whitespace-nowrap")}>
              {cell}
            </span>
          )),
        )}
      </div>
    </section>
  )
}
