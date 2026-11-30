import * as React from "react"
import { Button, ControlField, Input, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, Tex, formatSI, tex } from "@/lab"

/* A chip resistor seen from above: black body, white print, tinned end caps. Real-part colours, so they are data. */
const CHIP = {
  body: "#232323", // design-allow: color real del cuerpo de una resistencia SMD
  mark: "#f2f2f2", // design-allow: color real de la marca de una resistencia SMD
  cap: "#c4c7ca", // design-allow: color real de los terminales de una resistencia SMD
}

const PRESETS = ["103", "472", "100", "4R7", "1002", "000"]

type Parsed = { ok: true; value: number; style: string; tolerance: string; explain: React.ReactNode; caution?: boolean } | { ok: false; explain: string }

/** Decode a chip-resistor marking: three or four digits, or an R standing in for the decimal point. Never returns NaN. */
function parseSmd(raw: string): Parsed {
  const s = raw.trim().toUpperCase()
  const jumper: Parsed = { ok: true, value: 0, style: "Puente de 0 Ω", tolerance: "—", explain: "Los dígitos son 0: es una resistencia de 0 Ω, que se usa como puente para cruzar una pista o dejar opciones previstas." }
  if (/^0{1,4}$/.test(s)) return jumper

  const withR = /^(\d*)R(\d*)$/.exec(s)
  if (withR && (s.length === 3 || s.length === 4)) {
    const value = Number(`${withR[1] || "0"}.${withR[2] || "0"}`)
    if (value === 0) return jumper
    return {
      ok: true,
      value,
      style: "R como coma decimal",
      tolerance: s.length === 3 ? "en general ±5 %" : "en general ±1 %",
      explain: `La R ocupa el lugar de la coma decimal: ${s} se lee ${withR[1] || "0"}.${withR[2] || "0"} Ω. Los valores chicos con decimales no se pueden escribir “agregando ceros”, así que se marcan así.`,
    }
  }

  if (/^\d{3,4}$/.test(s)) {
    const nSig = s.length - 1
    const sig = Number(s.slice(0, nSig))
    const zeros = Number(s[nSig])
    if (sig === 0) return jumper
    const value = sig * 10 ** zeros
    const head = `Los primeros ${nSig === 2 ? "dos" : "tres"} dígitos, ${s.slice(0, nSig)}, son el valor, y el último, ${zeros} `
    return {
      ok: true,
      value,
      style: nSig === 2 ? "Tres dígitos" : "Cuatro dígitos",
      tolerance: nSig === 2 ? "en general ±5 %" : "en general ±1 %",
      caution: zeros === 0,
      explain:
        zeros === 0
          ? `${head} indica que no se agrega ningún cero: ${s} es ${formatSI(value, "Ω")}, no ${s} Ω. Es la que más se lee mal.`
          : (
              <>
                {head} indica que se agregan {zeros} ceros: <Tex>{String.raw`${sig} \times 10^{${zeros}}\,\Omega = ${tex.si(value, "Ω")}`}</Tex>.
              </>
            ),
    }
  }

  return { ok: false, explain: "No se reconoce esta marca. Acepta códigos de tres o cuatro dígitos y la notación con R como coma, por ejemplo 103, 1002 o 4R7." }
}

/** Type a chip-resistor marking (103, 4R7, 1002 …) and see the value it stands for. */
export function SmdCodeLab() {
  const [text, setText] = React.useState("103")
  const parsed = parseSmd(text)
  const shown = text.trim().toUpperCase().slice(0, 4) || "?"
  return (
    <Lab title="Lector de códigos SMD" hint="Escribí el código de tres o cuatro dígitos impreso en la resistencia, o tocá uno de los ejemplos." onReset={() => setText("103")}>
      <LabStage>
        <Schematic width={300} height={112} label={`Una resistencia SMD con la marca ${shown}`}>
          <rect x={78} y={24} width={144} height={60} rx={3} fill={CHIP.cap} />
          <rect x={102} y={24} width={96} height={60} fill={CHIP.body} />
          <Label x={150} y={64} size={28} weight={600} color={CHIP.mark}>
            {shown}
          </Label>
          <Label x={150} y={104} muted>
            0603 real: 1.6 × 0.8 mm
          </Label>
        </Schematic>
      </LabStage>
      <LabControls>
        <ControlField label="Código">
          <Input className="w-28" value={text} maxLength={4} onChange={(e) => setText(e.target.value.slice(0, 4))} aria-label="Código impreso en la resistencia SMD" spellCheck={false} autoComplete="off" />
        </ControlField>
        <ControlField label="Probá estos">
          {PRESETS.map((code) => (
            <Button key={code} size="sm" className="tabular" aria-label={`Escribir ${code}`} onClick={() => setText(code)}>
              {code}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="Valor" value={parsed.ok ? formatSI(parsed.value, "Ω") : "—"} />
        <Readout label="Notación" value={parsed.ok ? parsed.style : "—"} />
        <Readout label="Tolerancia" value={parsed.ok ? parsed.tolerance : "—"} />
      </LabReadouts>
      <LabNote tone={!parsed.ok || parsed.caution ? "warn" : "neutral"}>{parsed.explain}</LabNote>
    </Lab>
  )
}
