import * as React from "react"
import { Check, X as Cross } from "lucide-react"
import { cn } from "@/lib/utils"
import { Battery, Bjt, Button, Capacitor, Crystal, Diode, Fuse, Gate, Ground, Inductor, Lab, LabNote, LabStage, Led, Mosfet, OpAmp, Resistor, Schematic, Switch, Wire } from "@/lab"
import { shuffled } from "./kit"

/*
 * Canvas 200 × 100, every symbol centred on (100, 50). Transistors sit at x − 6 so the
 * body (gate / base lead to the right-hand leads) looks centred; the op-amp at x − 2.
 * No designators or values are drawn: they would give the answer away.
 */
const X = 100
const Y = 50

interface Question {
  /** The right name. */
  name: string
  /** Three wrong names that look plausible next to this symbol. */
  wrong: [string, string, string]
  why: string
  draw: React.ReactNode
}

const DIODES = ["Diodo común", "Diodo zener", "Diodo Schottky", "LED"]
const TRANSISTORS = ["Transistor NPN", "Transistor PNP", "MOSFET canal N", "MOSFET canal P"]
const others = (all: string[], right: string) => all.filter((n) => n !== right) as [string, string, string]

const QUESTIONS: Question[] = [
  { name: "Resistencias", wrong: ["Inductor", "Fusible", "Cristal"], why: "El zigzag es la resistencia en norma ANSI; designador R.", draw: <Resistor x={X} y={Y} /> },
  { name: "Resistencias", wrong: ["Fusible", "Capacitor", "Cristal"], why: "La norma IEC dibuja la resistencia como rectángulo vacío; designador R. El fusible es un rectángulo con una línea que lo atraviesa.", draw: <Resistor x={X} y={Y} variant="iec" /> },
  { name: "Capacitor electrolítico", wrong: ["Capacitor sin polaridad", "Batería", "Cristal"], why: "Dos placas del mismo largo y un «+»: electrolítico con polaridad, designador C. La batería tiene una placa larga y otra corta.", draw: <Capacitor x={X} y={Y} polarized /> },
  { name: "Capacitor", wrong: ["Batería", "Cristal", "Interruptor"], why: "Dos placas paralelas sin «+»: capacitor sin polaridad, designador C.", draw: <Capacitor x={X} y={Y} /> },
  { name: "Inductor", wrong: ["Resistencias", "Fusible", "Cristal"], why: "Una fila de semicírculos es una bobina: inductor, designador L.", draw: <Inductor x={X} y={Y} /> },
  { name: "Diodo común", wrong: others(DIODES, "Diodo común"), why: "Triángulo con raya recta, sin codos ni flechas: diodo común, designador D. La raya es el negativo.", draw: <Diode x={X} y={Y} /> },
  { name: "Diodo zener", wrong: others(DIODES, "Diodo zener"), why: "Raya con codos en las puntas: diodo zener, que se usa en inversa.", draw: <Diode x={X} y={Y} variant="zener" /> },
  { name: "Diodo Schottky", wrong: others(DIODES, "Diodo Schottky"), why: "Raya con las puntas en S: diodo Schottky, de baja caída y rápido.", draw: <Diode x={X} y={Y} variant="schottky" /> },
  { name: "LED", wrong: others(DIODES, "LED"), why: "Dos flechas hacia afuera indican luz: LED, designador D o LED.", draw: <Led x={X} y={Y + 4} /> },
  { name: "Transistor NPN", wrong: others(TRANSISTORS, "Transistor NPN"), why: "Base como raya gruesa y flecha del emisor hacia afuera: transistor NPN, designador Q.", draw: <Bjt x={X - 6} y={Y} /> },
  { name: "Transistor PNP", wrong: others(TRANSISTORS, "Transistor PNP"), why: "Flecha hacia adentro, apuntando a la base: transistor PNP.", draw: <Bjt x={X - 6} y={Y} type="pnp" /> },
  { name: "MOSFET canal N", wrong: others(TRANSISTORS, "MOSFET canal N"), why: "Compuerta separada del canal por una ranura (compuerta aislada), flecha hacia el canal: MOSFET canal N, designador Q.", draw: <Mosfet x={X - 6} y={Y} /> },
  { name: "MOSFET canal P", wrong: others(TRANSISTORS, "MOSFET canal P"), why: "Compuerta aislada, flecha alejándose del canal: MOSFET canal P.", draw: <Mosfet x={X - 6} y={Y} type="p" /> },
  { name: "Cristal", wrong: ["Capacitor", "Fusible", "Batería"], why: "Un cristal entre dos placas: cristal, designador Y.", draw: <Crystal x={X} y={Y} /> },
  { name: "Fusible", wrong: ["Resistencias", "Cristal", "Inductor"], why: "Rectángulo atravesado por una línea: fusible, designador F.", draw: <Fuse x={X} y={Y} /> },
  { name: "Batería", wrong: ["Capacitor electrolítico", "Capacitor", "Cristal"], why: "Una placa larga y una corta; la larga es el positivo: batería, designador BT.", draw: <Battery x={X} y={Y} /> },
  { name: "Interruptor", wrong: ["Fusible", "Diodo", "Capacitor"], why: "Una palanca levantada: interruptor, designador SW. Al apretarlo, los extremos se unen.", draw: <Switch x={X} y={Y + 4} /> },
  { name: "Amplificador operacional", wrong: ["Compuerta AND", "Compuerta NOT", "Diodo"], why: "Triángulo con dos entradas a la izquierda marcadas − y +: amplificador operacional, designador U. La NOT tiene un circulito en la salida y una sola entrada.", draw: <OpAmp x={X - 2} y={Y} /> },
  { name: "Compuerta NOT", wrong: ["Amplificador operacional", "Diodo", "Compuerta AND"], why: "Triángulo con circulito en la salida: compuerta NOT, la salida es la inversa de la entrada. El chip lleva designador U.", draw: <Gate x={X} y={Y} type="not" /> },
  {
    name: "Masa",
    wrong: ["Alimentación", "Antena", "Punto de prueba"],
    why: "Rayas horizontales de mayor a menor: masa (GND), la referencia de 0 V. Todos los lugares donde aparece están conectados.",
    draw: (
      <>
        <Wire points={[[X, Y - 26], [X, Y - 6]]} />
        <Ground x={X} y={Y - 6} />
      </>
    ),
  },
]

/** Seed of the first round; each "Otra ronda" moves to the next seed, so every round has its own fixed order. */
const SEED = 2024

/** A symbol-naming game: one symbol, four names, a one-line explanation and a running score. */
export function SymbolQuizLab() {
  const [round, setRound] = React.useState(0)
  const [pos, setPos] = React.useState(0)
  const [picked, setPicked] = React.useState<string | null>(null)
  const [score, setScore] = React.useState(0)

  const order = React.useMemo(() => shuffled(QUESTIONS, SEED + round), [round])
  const q = order[Math.min(pos, order.length - 1)]
  const options = React.useMemo(() => shuffled([q.name, ...q.wrong], SEED * 31 + round * 101 + pos), [q, round, pos])
  const answered = picked != null
  const right = picked === q.name
  const last = pos === order.length - 1

  const pick = (name: string) => {
    if (answered) return
    setPicked(name)
    if (name === q.name) setScore((s) => s + 1)
  }
  const next = () => {
    if (!answered) return
    if (last) {
      setRound((r) => r + 1)
      setPos(0)
      setScore(0)
    } else {
      setPos((p) => p + 1)
    }
    setPicked(null)
  }
  const reset = () => {
    setRound(0)
    setPos(0)
    setPicked(null)
    setScore(0)
  }

  const done = pos + (answered ? 1 : 0)
  return (
    <Lab title="Reconocer símbolos" hint="Mirá el dibujo y elegí el nombre. Al responder te digo cómo se reconoce; después tocá «Siguiente»." onReset={reset}>
      <LabStage>
        <p className="mb-2 text-center text-small text-muted-foreground">
          Pregunta <span className="tabular">{pos + 1}</span> de <span className="tabular">{order.length}</span>: ¿qué símbolo es?
        </p>
        <Schematic width={200} height={100} label="Símbolo a reconocer">
          {q.draw}
        </Schematic>
      </LabStage>
      <div className="grid gap-2 px-4 py-3 @md:grid-cols-2" role="group" aria-label="Opciones">
        {options.map((name) => {
          const isRight = answered && name === q.name
          const isWrong = answered && name === picked && !right
          return (
            <Button
              key={name}
              disabled={answered && !isRight && !isWrong}
              onClick={() => pick(name)}
              aria-pressed={name === picked}
              className={cn("justify-start", isRight && "border-success bg-success-subtle hover:bg-success-subtle", isWrong && "border-destructive bg-destructive-subtle hover:bg-destructive-subtle")}
            >
              {isRight ? <Check aria-hidden className="text-success" /> : isWrong ? <Cross aria-hidden className="text-destructive" /> : null}
              {name}
            </Button>
          )
        })}
      </div>
      <LabNote tone={!answered ? "neutral" : right ? "good" : "bad"}>
        {!answered ? "Elegí un nombre." : `${right ? "Correcto." : `No, es ${q.name}. `}${q.why}`}
      </LabNote>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <p className="text-small text-muted-foreground">
          Puntaje <span className="tabular font-medium text-foreground">{score}</span> / <span className="tabular">{done}</span>
          {answered && last && `; ronda terminada${score === order.length ? ", todas bien" : ""}`}
        </p>
        <Button size="sm" variant={answered ? "primary" : "secondary"} disabled={!answered} onClick={next}>
          {last ? "Otra ronda" : "Siguiente"}
        </Button>
      </div>
    </Lab>
  )
}
