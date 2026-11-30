import type * as React from "react"
import { Link } from "react-router-dom"
import { Page, PageHeader, Section } from "@/components/ui/page"
import { Antenna, Battery, Bjt, Capacitor, Chip, Crystal, Diode, Fuse, Gate, Ground, Inductor, Junction, Lamp, Led, Meter, Mosfet, OpAmp, Port, Potentiometer, Rail, Resistor, Schematic, Source, Switch, Wire } from "@/lab"

interface SymbolItem {
  name: string
  /** Reference designator prefix on real schematics. */
  designator?: string
  note: string
  draw: React.ReactNode
}

// Each picture is 150 × 90 with the part centred at (75, 48).
const X = 75
const Y = 48

const GROUPS: { title: string; lesson?: { to: string; label: string }; items: SymbolItem[] }[] = [
  {
    title: "Resistencia, capacitor, inductor",
    lesson: { to: "/learn/components", label: "Componentes básicos" },
    items: [
      { name: "Resistencia", designator: "R", note: "Limitar corriente, dividir tensión, pull-up. El zigzag es el dibujo estadounidense (ANSI).", draw: <Resistor x={X} y={Y} /> },
      { name: "Resistencia (IEC)", designator: "R", note: "La norma IEC (y la china GB) la dibujan como un rectángulo; significa lo mismo.", draw: <Resistor x={X} y={Y} variant="iec" /> },
      { name: "Resistencia variable", designator: "RV", note: "La flecha oblicua indica que el valor se puede ajustar.", draw: <Resistor x={X} y={Y} variable /> },
      { name: "Potenciómetro", designator: "RP", note: "Tres terminales: los extremos son la resistencia completa y la flecha del medio es el cursor.", draw: <Potentiometer x={X} y={Y + 6} /> },
      { name: "Capacitor", designator: "C", note: "Dos placas paralelas, sin polaridad.", draw: <Capacitor x={X} y={Y} /> },
      { name: "capacitor electrolítico", designator: "C", note: "Con polaridad: el lado “+” va al potencial más alto; si se conecta al revés, se daña.", draw: <Capacitor x={X} y={Y} polarized /> },
      { name: "Inductor", designator: "L", note: "Una serie de espiras.", draw: <Inductor x={X} y={Y} /> },
      { name: "Inductor con núcleo", designator: "L", note: "Las dos líneas indican núcleo de hierro o de ferrita.", draw: <Inductor x={X} y={Y} core /> },
      { name: "cristal", designator: "Y", note: "Un cristal de cuarzo entre dos placas; da una frecuencia de reloj precisa.", draw: <Crystal x={X} y={Y} /> },
      { name: "Fusible", designator: "F", note: "Se funde si la corriente es excesiva y protege el resto del circuito.", draw: <Fuse x={X} y={Y} /> },
    ],
  },
  {
    title: "Alimentación y masa",
    lesson: { to: "/learn/schematics/reading-schematics", label: "Cómo leer un esquemático" },
    items: [
      { name: "batería", designator: "BT", note: "La línea larga es el positivo; la corta y gruesa, el negativo.", draw: <Battery x={X} y={Y} /> },
      { name: "Fuente de tensión continua", designator: "V", note: "Fuente de tensión ideal, con su polaridad marcada.", draw: <Source x={X} y={Y} /> },
      { name: "Fuente de alterna", designator: "V", note: "Una senoidal dentro de un círculo.", draw: <Source x={X} y={Y} kind="ac" /> },
      { name: "Fuente de corriente", designator: "I", note: "La flecha indica el sentido de la corriente.", draw: <Source x={X} y={Y} kind="current" /> },
      {
        name: "Masa",
        designator: "GND",
        note: "Referencia de 0 V. Todos los puntos con este símbolo están conectados entre sí.",
        draw: (
          <>
            <Wire points={[[X, Y - 22], [X, Y - 6]]} />
            <Ground x={X} y={Y - 6} />
          </>
        ),
      },
      {
        name: "Riel de alimentación",
        designator: "VCC",
        note: "Una rayita con un nombre. Los símbolos con el mismo nombre están conectados entre sí.",
        draw: (
          <>
            <Rail x={X} y={Y + 6} label="3V3" />
            <Wire points={[[X, Y + 6], [X, Y + 24]]} />
          </>
        ),
      },
    ],
  },
  {
    title: "Diodos",
    lesson: { to: "/learn/semiconductors/diodes", label: "Diodos" },
    items: [
      { name: "Diodos", designator: "D", note: "El triángulo apunta en el sentido en que pasa la corriente; la barra marca el negativo (cátodo).", draw: <Diode x={X} y={Y} /> },
      { name: "Diodo Zener", designator: "D / ZD", note: "La barra tiene los extremos doblados. Trabaja en inversa y mantiene la tensión en su valor nominal.", draw: <Diode x={X} y={Y} variant="zener" /> },
      { name: "Diodo Schottky", designator: "D", note: "La barra tiene los extremos en forma de S. Caída baja y conmutación rápida.", draw: <Diode x={X} y={Y} variant="schottky" /> },
      { name: "Diodo emisor de luz (LED)", designator: "D / LED", note: "Las dos flechas hacia afuera indican que emite luz.", draw: <Led x={X} y={Y + 4} brightness={0.9} /> },
      { name: "Fotodiodo", designator: "D", note: "Las dos flechas hacia adentro indican que recibe luz.", draw: <Diode x={X} y={Y + 4} variant="photo" /> },
    ],
  },
  {
    title: "Transistores",
    lesson: { to: "/learn/semiconductors/bjt", label: "Transistor bipolar (BJT)" },
    items: [
      { name: "Transistor NPN", designator: "Q", note: "La flecha está en el emisor y apunta hacia afuera. A la izquierda la base, arriba el colector.", draw: <Bjt x={X - 6} y={Y - 3} /> },
      { name: "Transistor PNP", designator: "Q", note: "La flecha apunta hacia adentro, hacia la base.", draw: <Bjt x={X - 6} y={Y - 3} type="pnp" /> },
      { name: "MOSFET canal N", designator: "Q", note: "A la izquierda la compuerta, arriba el drenador, abajo la fuente. La flecha apunta al canal.", draw: <Mosfet x={X - 6} y={Y - 3} /> },
      { name: "MOSFET canal P", designator: "Q", note: "La flecha se aleja del canal.", draw: <Mosfet x={X - 6} y={Y - 3} type="p" /> },
    ],
  },
  {
    title: "Circuitos integrados y compuertas",
    lesson: { to: "/learn/digital/logic-gates", label: "Niveles lógicos y compuertas" },
    items: [
      { name: "Amplificador operacional", designator: "U", note: "Triángulo: dos entradas a la izquierda (−, +) y la salida a la derecha.", draw: <OpAmp x={X - 2} y={Y - 3} /> },
      { name: "Chip", designator: "U", note: "Los demás chips se dibujan como un rectángulo con el nombre de cada pin.", draw: <Chip x={X} y={Y - 3} w={100} h={50} label="U1" left={["VCC", "IN"]} right={["OUT", "GND"]} /> },
      { name: "Compuerta AND", designator: "AND", note: "La salida es 1 solo si todas las entradas son 1.", draw: <Gate x={X} y={Y - 4} type="and" /> },
      { name: "Compuerta OR", designator: "OR", note: "Si alguna entrada es 1, la salida es 1.", draw: <Gate x={X} y={Y - 4} type="or" /> },
      { name: "Compuerta NOT", designator: "NOT", note: "La salida es la inversa de la entrada. El círculo indica negación.", draw: <Gate x={X} y={Y - 4} type="not" /> },
      { name: "Compuerta NAND", designator: "NAND", note: "Una AND con el círculo de negación a la salida.", draw: <Gate x={X} y={Y - 4} type="nand" /> },
      { name: "Compuerta NOR", designator: "NOR", note: "Una OR con negación a la salida.", draw: <Gate x={X} y={Y - 4} type="nor" /> },
      { name: "Compuerta XOR", designator: "XOR", note: "La salida es 1 solo si las dos entradas son distintas.", draw: <Gate x={X} y={Y - 4} type="xor" /> },
    ],
  },
  {
    title: "Interruptores, indicadores y conexiones",
    lesson: { to: "/learn/schematics/symbols", label: "símbolos esquemáticos" },
    items: [
      { name: "Interruptor", designator: "SW", note: "Con la palanca levantada está abierto; acostada, cerrado.", draw: <Switch x={X} y={Y + 4} /> },
      { name: "Lámpara", designator: "HL", note: "Una cruz dentro de un círculo.", draw: <Lamp x={X} y={Y} brightness={0.7} /> },
      { name: "Voltímetro", designator: "V", note: "Se conecta en paralelo con el componente medido.", draw: <Meter x={X} y={Y} letter="V" /> },
      { name: "Amperímetro", designator: "A", note: "Se conecta en serie con la rama medida.", draw: <Meter x={X} y={Y} letter="A" /> },
      { name: "Motor", designator: "M", note: "Una M dentro de un círculo.", draw: <Meter x={X} y={Y} letter="M" /> },
      { name: "antena", designator: "ANT", note: "Por acá entra y sale la señal de RF.", draw: <Antenna x={X} y={Y + 22} /> },
      {
        name: "Unión",
        note: "Un punto lleno en el cruce indica que los cables están conectados.",
        draw: (
          <>
            <Wire points={[[X - 34, Y], [X + 34, Y]]} />
            <Wire points={[[X, Y - 26], [X, Y + 26]]} />
            <Junction x={X} y={Y} />
          </>
        ),
      },
      {
        name: "Cruce sin conexión",
        note: "Un cruce sin punto: los cables solo se cruzan, no se tocan.",
        draw: (
          <>
            <Wire points={[[X - 34, Y], [X + 34, Y]]} />
            <Wire points={[[X, Y - 26], [X, Y + 26]]} />
          </>
        ),
      },
      {
        name: "Puerto / punto de prueba",
        designator: "TP",
        note: "Un círculo vacío con nombre: por acá entra o sale una señal, o se apoya la punta de medición.",
        draw: (
          <>
            <Wire points={[[X - 34, Y], [X - 4, Y]]} />
            <Port x={X} y={Y} label="OUT" />
          </>
        ),
      },
    ],
  },
]

/** The symbols drawn by the same kit the lessons use, so what you learn here is what you see there. */
export function SymbolsPage() {
  return (
    <Page width="wide">
      <PageHeader title="Símbolos" info="Los símbolos más comunes del esquemático: cómo son, qué letra de designador usan y cómo se leen." />
      {GROUPS.map((group) => (
        <Section
          key={group.title}
          title={group.title}
          actions={
            group.lesson && (
              <Link to={group.lesson.to} className="text-small text-muted-foreground underline decoration-input underline-offset-4 hover:text-foreground">
                Lección relacionada: {group.lesson.label}
              </Link>
            )
          }
        >
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {group.items.map((item) => (
              <li key={item.name} className="overflow-hidden rounded-lg border">
                <div className="bg-sunken px-2 py-1">
                  <Schematic width={150} height={90} minScale={0.6} label={item.name}>
                    {item.draw}
                  </Schematic>
                </div>
                <div className="border-t px-3 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-body font-medium">{item.name}</span>
                    {item.designator && <span className="tabular shrink-0 text-caption text-faint-foreground">{item.designator}</span>}
                  </div>
                  <p className="mt-0.5 text-small text-muted-foreground">{item.note}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </Page>
  )
}
