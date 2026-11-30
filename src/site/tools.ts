import { BatteryMedium, Binary, Combine, Divide, Hourglass, Lightbulb, Omega, Palette, RadioTower, Timer, Volume2, Waves, type LucideIcon } from "lucide-react"

/*
 * The toolbox's list: names, icons, order and search words. The sidebar's ⌘K palette reads it, so it
 * stays free of the calculators themselves (those, with KaTeX, load with the tools page).
 * Ids are URLs (/tools/<id>): don't rename one that has shipped.
 */
export interface ToolMeta {
  id: string
  title: string
  icon: LucideIcon
  /** Extra words the ⌘K palette matches. */
  keywords: string[]
  /** The lesson that explains it: "basics/ohms-law". */
  lesson?: string
}

export const TOOL_GROUPS: { label: string; tools: ToolMeta[] }[] = [
  {
    label: "Componentes",
    tools: [
      { id: "color-code", title: "Código de colores de resistencias", icon: Palette, keywords: ["color code", "resistor", "bandas de color", "código de colores", "lectura", "E24", "E96"], lesson: "components/resistors" },
      { id: "led", title: "Resistencia limitadora para LED", icon: Lightbulb, keywords: ["LED", "resistencia limitadora", "current limiting", "caída de tensión"], lesson: "semiconductors/leds-zeners" },
      { id: "series-parallel", title: "Resistencias en serie y en paralelo", icon: Combine, keywords: ["series", "parallel", "serie", "paralelo", "resistencia equivalente"], lesson: "basics/series-parallel" },
    ],
  },
  {
    label: "Circuitos",
    tools: [
      { id: "ohm", title: "Ley de Ohm y potencia", icon: Omega, keywords: ["ohm's law", "V=IR", "ohm", "corriente", "tensión", "potencia"], lesson: "basics/ohms-law" },
      { id: "divider", title: "Divisor de tensión", icon: Divide, keywords: ["voltage divider", "divisor", "resistencias del divisor"], lesson: "basics/voltage-divider" },
      { id: "battery", title: "Autonomía de batería", icon: BatteryMedium, keywords: ["battery", "mAh", "autonomía", "batería"], lesson: "basics/power-energy" },
    ],
  },
  {
    label: "CA y RF",
    tools: [
      { id: "rc", title: "Constante de tiempo RC y frecuencia de corte", icon: Hourglass, keywords: ["RC", "time constant", "cutoff", "constante de tiempo", "frecuencia de corte", "filtro"], lesson: "ac-signals/rc-filters" },
      { id: "lc", title: "Frecuencia de resonancia LC", icon: Waves, keywords: ["LC", "resonance", "resonancia", "frecuencia de resonancia"], lesson: "ac-signals/resonance" },
      { id: "decibel", title: "Conversión de decibeles", icon: Volume2, keywords: ["dB", "dBm", "decibel", "decibel"], lesson: "ac-signals/spectrum" },
      { id: "wavelength", title: "Frecuencia y longitud de onda", icon: RadioTower, keywords: ["wavelength", "frequency", "longitud de onda", "antena", "antenna"], lesson: "rf/em-waves" },
    ],
  },
  {
    label: "Digital y temporización",
    tools: [
      { id: "adc", title: "Resolución del ADC", icon: Binary, keywords: ["ADC", "LSB", "resolución", "tensión de referencia"], lesson: "digital/adc-dac" },
      { id: "555", title: "555 astable", icon: Timer, keywords: ["555", "astable", "oscilador", "ciclo de trabajo"], lesson: "analog/oscillators-555" },
    ],
  },
]

/** Every tool in on-screen order. The first is what /tools opens on a wide screen. */
export const TOOLS: ToolMeta[] = TOOL_GROUPS.flatMap((g) => g.tools)

export const toolPath = (id: string) => `/tools/${id}`
