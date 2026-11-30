import * as React from "react"
import { Bjt, Capacitor, Chip, ControlField, Crystal, Diode, Ground, Inductor, Junction, Lab, LabControls, LabStage, Label, Mosfet, Port, Rail, Resistor, Schematic, Select, Switch, Tex, Wire, chipPins, type ChipSpec } from "@/lab"

/*
 * Eight building blocks that turn up on nearly every board. Each one is a small
 * static schematic plus: what it is for, what goes wrong without it, typical values.
 */

/* ---------- "a pull-up node feeding one chip pin": reset, button input, battery divider ----------
 * Canvas 320 × 172.
 *   rail at (80, 30); upper part (80, 30…90), text left ending at x 64 (resistor) ; junction (80, 90)
 *   lower part (80, 90…150) → ground (80, 150), text left
 *   parallel part (150, 90…150) → ground (150, 150), text right from x ≈ 170; junction (150, 90)
 *   wire (80, 90)–(216, 90) to the chip pin; chip box 230…310 × 65…115, its title above at (270, 56)
 */
const PIN_CHIP = (pin: string): ChipSpec => ({ x: 270, y: 90, w: 80, h: 50, left: [pin] })

function PinNode({ rail, pin, upper, lower, parallel, title }: { rail: string; pin: string; upper: React.ReactNode; lower: React.ReactNode; parallel: React.ReactNode; title: string }) {
  const spec = PIN_CHIP(pin)
  const p = chipPins(spec)[pin]
  return (
    <>
      <Rail x={80} y={30} label={rail} />
      {upper}
      <Junction x={80} y={90} />
      {lower}
      <Ground x={80} y={150} />
      <Junction x={150} y={90} />
      {parallel}
      <Ground x={150} y={150} />
      <Wire points={[[80, 90], p]} />
      <Chip {...spec} />
      <Label x={270} y={56}>
        {title}
      </Label>
    </>
  )
}

interface Block {
  value: string
  label: string
  /** What the drawing shows, for screen readers. */
  alt: string
  width: number
  height: number
  draw: React.ReactNode
  why: React.ReactNode
  without: string
  values: [string, React.ReactNode][]
}

const BLOCKS: Block[] = [
  {
    value: "decouple",
    label: "Capacitores de desacople",
    alt: "El pin VDD del chip va a 3.3 V, con dos capacitores a masa al lado, de 100 nF y 10 μF",
    width: 330,
    height: 170,
    /*
     * rail (40, 40); bus (40, 40)–(280, 40)–(280, 56) to VDD; junctions (100, 40), (170, 40)
     * C2 10 μF at (100, 70) → ground (100, 100), text left ending at 80; C1 100 nF at (170, 70) → ground, text right from 190
     * chip box 240…320 × 70…130: VDD (280, 56), GND (280, 144) → ground
     */
    draw: (
      <>
        <Rail x={40} y={40} label="3V3" />
        <Wire points={[[40, 40], [280, 40], [280, 56]]} />
        <Junction x={100} y={40} />
        <Junction x={170} y={40} />
        <Capacitor x={100} y={70} rot={90} label="C2" value="10 μF" labelSide="left" />
        <Ground x={100} y={100} />
        <Capacitor x={170} y={70} rot={90} label="C1" value="100 nF" />
        <Ground x={170} y={100} />
        <Chip x={280} y={100} w={80} h={60} top={["VDD"]} bottom={["GND"]} label="U1" sub="Chip" />
        <Ground x={280} y={144} />
      </>
    ),
    why: "Cuando el chip conmuta por dentro, pide un pico de corriente en pocos nanosegundos y el regulador lejano no llega. El capacitor pegado al pin pone primero la carga.",
    without: "Aparecen picos y caídas en la alimentación: el programa se cuelga, hay resets raros y el ADC salta.",
    values: [
      ["Capacitor chico", "Un 100 nF por pin de alimentación, pegado al pin"],
      ["Capacitor grande", "Unos 10 μF por grupo de alimentación"],
      ["Tipo", "Cerámico X7R o X5R"],
    ],
  },
  {
    value: "reset",
    label: "Circuito de reset",
    alt: "3.3 V por una resistencia de 10 kΩ al pin NRST del micro; NRST con un capacitor de 100 nF a masa y un pulsador de reset en paralelo con el capacitor",
    width: 320,
    height: 172,
    draw: (
      <PinNode
        rail="3V3"
        pin="NRST"
        title="U1 micro"
        upper={<Resistor x={80} y={60} rot={90} label="R1" value="10 kΩ" labelSide="left" />}
        lower={<Capacitor x={80} y={120} rot={90} label="C1" value="100 nF" labelSide="left" />}
        parallel={<Switch x={150} y={120} rot={90} label="SW1" value="Reset" />}
      />
    ),
    why: (
      <>
        Al encender, el capacitor se carga desde 0 V y NRST se queda un rato en bajo (<Tex>{String.raw`\tau = RC = 1\,\mathrm{ms}`}</Tex>), y el reset se suelta cuando la alimentación ya está estable. Apretar el pulsador pone el capacitor en corto: es el reset manual.
      </>
    ),
    without: "Si la alimentación sube despacio, el chip puede arrancar antes de tener tensión suficiente y a veces no inicia.",
    values: [
      ["R", "10 kΩ (muchos micros ya traen pull-up interna y se puede omitir)"],
      ["C", "100 nF"],
      ["Ojo", "El 8051 se resetea con nivel alto: el capacitor va a la alimentación y la resistencia a masa"],
    ],
  },
  {
    value: "crystal",
    label: "Circuito del cristal",
    alt: "Cristal de 8 MHz entre OSC_IN y OSC_OUT del micro, con un capacitor de 20 pF a masa en cada extremo",
    width: 320,
    height: 196,
    /*
     * chip box 80…240 × 30…70, pins OSC_IN (120, 84) and OSC_OUT (200, 84); title (160, 22)
     * crystal (160, 110): (130…190); wires pin → (x, 110) → crystal; junctions (120, 110), (200, 110)
     * C1 (120, 110…170) text left ending at 100; C2 (200, 110…170) text right from 220; grounds at y 170
     * crystal text below it (y 139 / 154), between the two capacitors
     */
    draw: (
      <>
        <Chip x={160} y={50} w={160} h={40} bottom={["OSC_IN", "OSC_OUT"]} pitch={80} />
        <Label x={160} y={22}>
          U1 micro
        </Label>
        <Wire points={[[120, 84], [120, 110], [130, 110]]} />
        <Wire points={[[200, 84], [200, 110], [190, 110]]} />
        <Junction x={120} y={110} />
        <Junction x={200} y={110} />
        <Crystal x={160} y={110} label="Y1" value="8 MHz" labelSide="bottom" />
        <Capacitor x={120} y={140} rot={90} label="C1" value="20 pF" labelSide="left" />
        <Capacitor x={200} y={140} rot={90} label="C2" value="20 pF" />
        <Ground x={120} y={170} />
        <Ground x={200} y={170} />
      </>
    ),
    why: "El cristal y el amplificador inversor del chip forman el oscilador; los dos capacitores de carga lo hacen oscilar estable en la frecuencia nominal.",
    without: "Con capacitores de carga incorrectos la frecuencia se corre, arranca lento o no arranca. Sin cristal externo se puede usar el oscilador RC interno, pero su exactitud suele ser de 1 %: no alcanza para USB ni para medir tiempo con precisión.",
    values: [
      ["Cristal", "Comunes 8 MHz y 12 MHz; 32.768 kHz para el reloj de tiempo real"],
      [
        "Capacitores de carga",
        <>
          <Tex>{String.raw`C \approx 2 \times (C_L - C_s)`}</Tex>, típico 10–22 pF
        </>,
      ],
      ["Disposición", "Cristal y capacitores pegados al chip, sin otras pistas debajo"],
    ],
  },
  {
    value: "button",
    label: "Entrada de pulsador",
    alt: "3.3 V por una pull-up de 10 kΩ al pin PA0 del micro; PA0 a masa por el pulsador, con un 100 nF opcional en paralelo",
    width: 320,
    height: 172,
    draw: (
      <PinNode
        rail="3V3"
        pin="PA0"
        title="U1 micro"
        upper={<Resistor x={80} y={60} rot={90} label="R1" value="10 kΩ" labelSide="left" />}
        lower={<Switch x={80} y={120} rot={90} label="SW1" labelSide="left" />}
        parallel={<Capacitor x={150} y={120} rot={90} label="C1" value="100 nF opcional" />}
      />
    ),
    why: "La pull-up le da al pin un nivel alto por defecto; al apretar, el pulsador lo lleva a masa y queda en bajo.",
    without: "El pin queda al aire y la lectura salta con cualquier interferencia.",
    values: [
      ["Pull-up", "10 kΩ, o activar la pull-up interna"],
      ["Capacitor antirrebote", "100 nF opcional; igual hace falta antirrebote por software"],
      ["Lectura", "Suelto lee 1, apretado lee 0"],
    ],
  },
  {
    value: "reverse",
    label: "Protección contra inversión",
    alt: "Dos protecciones: arriba, un diodo Schottky en serie entre entrada y salida; abajo, un MOSFET canal P en serie, drenador a la entrada, fuente a la salida, compuerta a masa, con el diodo de cuerpo de la entrada a la salida",
    width: 340,
    height: 222,
    /*
     * Option 1 (y 40): port VIN (30, 40) – D1 (130…190) – port VOUT (300, 40); D1 text below (y 66 / 81)
     * Option 2 (line y 150): MOSFET at (160, 164) rot 270: drain (130, 150), source (190, 150), gate (160, 194) → ground
     *   body diode drawn at (160, 120): anode (130, 120), cathode (190, 120), joined by (130, 150)–(130, 120) and (190, 120)–(190, 150)
     *   junctions (130, 150), (190, 150); Q1 text at x 205 (y 172 / 187), below the output wire
     * captions at (10, 16) and (10, 112)
     */
    draw: (
      <>
        <Label x={10} y={16} anchor="start" size={12} muted>
          Opción 1: Schottky en serie
        </Label>
        <Port x={30} y={40} label="VIN" side="top" />
        <Wire points={[[30, 40], [130, 40]]} />
        <Diode x={160} y={40} variant="schottky" label="D1" value="SS34" labelSide="bottom" />
        <Wire points={[[190, 40], [300, 40]]} />
        <Port x={300} y={40} label="VOUT" side="top" />

        <Label x={10} y={112} anchor="start" size={12} muted>
          Opción 2: P-MOS
        </Label>
        <Port x={30} y={150} label="VIN" side="top" />
        <Wire points={[[30, 150], [130, 150]]} />
        <Mosfet x={160} y={164} rot={270} type="p" />
        <Diode x={160} y={120} label="Diodo de cuerpo" />
        <Wire points={[[130, 150], [130, 120]]} />
        <Wire points={[[190, 120], [190, 150]]} />
        <Junction x={130} y={150} />
        <Junction x={190} y={150} />
        <Wire points={[[190, 150], [300, 150]]} />
        <Port x={300} y={150} label="VOUT" side="top" />
        <Ground x={160} y={194} />
        <Label x={205} y={172} anchor="start">
          Q1
        </Label>
        <Label x={205} y={187} anchor="start" muted>
          AO3401
        </Label>
      </>
    ),
    why: (
      <>
        Si la alimentación se invierte, desconecta el resto del circuito. El diodo en serie es lo más simple; en el P-MOS bien conectado conduce primero el diodo de cuerpo, la tensión compuerta-fuente enciende el transistor y la caída queda en <Tex>{String.raw`I \times R_{DS(on)}`}</Tex>; invertido, ni el transistor ni el diodo de cuerpo conducen.
      </>
    ),
    without: "Si la batería o el adaptador se conectan al revés, el chip y los electrolíticos se rompen directamente.",
    values: [
      ["Diodo", "Schottky SS34, caída de 0.3–0.5 V"],
      ["P-MOS", "AO3401, caída de unos 0.05 V con 1 A"],
      ["Compuerta", "Si la entrada supera la tensión máxima de compuerta (12 V en el AO3401), agregá un zener y una resistencia en la compuerta"],
    ],
  },
  {
    value: "level",
    label: "Adaptador de niveles",
    alt: "Adaptador bidireccional con BSS138: fuente a la señal de 3.3 V con pull-up de 10 kΩ a 3.3 V; drenador a la señal de 5 V con pull-up de 10 kΩ a 5 V; compuerta a 3.3 V",
    width: 330,
    height: 156,
    /*
     * MOSFET at (170, 106) rot 90: gate (170, 76) up to the 3V3 rail at (170, 56); source (140, 120); drain (200, 120)
     * R1 (100, 60…120) from the 3V3 rail at (100, 60), text left ending at 84; R2 (240, 60…120) from the 5V rail, text right from 256
     * signal line y 120: port LV (40, 120) … (140, 120) and (200, 120) … port HV (300, 120); junctions (100, 120), (240, 120)
     * "Q1 BSS138" under the line at (170, 146)
     */
    draw: (
      <>
        <Rail x={100} y={60} label="3V3" />
        <Resistor x={100} y={90} rot={90} label="R1" value="10 kΩ" labelSide="left" />
        <Rail x={170} y={56} label="3V3" />
        <Wire points={[[170, 56], [170, 76]]} />
        <Mosfet x={170} y={106} rot={90} />
        <Rail x={240} y={60} label="5V" />
        <Resistor x={240} y={90} rot={90} label="R2" value="10 kΩ" />
        <Port x={40} y={120} label="LV" side="left" />
        <Wire points={[[40, 120], [140, 120]]} />
        <Junction x={100} y={120} />
        <Wire points={[[200, 120], [300, 120]]} />
        <Junction x={240} y={120} />
        <Port x={300} y={120} label="HV" side="right" />
        <Label x={170} y={146} muted>
          Q1 BSS138
        </Label>
      </>
    ),
    why: "Hay una pull-up de cada lado. Si el lado de 3.3 V baja, el transistor conduce y baja también el de 5 V; si baja el de 5 V, el diodo de cuerpo primero lleva el de 3.3 V a unos 0.7 V y el transistor conduce. Si nadie baja la línea, cada lado queda en su tensión.",
    without: "El alto de un componente de 5 V puede dañar un pin de 3.3 V; y el alto de 3.3 V puede no alcanzar para que el de 5 V lo lea.",
    values: [
      ["MOSFET", "BSS138 o 2N7002"],
      ["Pull-up", "4.7–10 kΩ de cada lado"],
      ["Sirve para", "Señales bidireccionales de colector abierto como I²C, hasta unos cientos de kHz"],
    ],
  },
  {
    value: "divider",
    label: "Medición de tensión de batería",
    alt: "La tensión de batería pasa por un divisor de dos 100 kΩ al pin ADC del micro, con 100 nF a masa en ese pin",
    width: 320,
    height: 172,
    draw: (
      <PinNode
        rail="VBAT"
        pin="ADC"
        title="U1 micro"
        upper={<Resistor x={80} y={60} rot={90} label="R1" value="100 kΩ" labelSide="left" />}
        lower={<Resistor x={80} y={120} rot={90} label="R2" value="100 kΩ" labelSide="left" />}
        parallel={<Capacitor x={150} y={120} rot={90} label="C1" value="100 nF" />}
      />
    ),
    why: "El ADC del micro llega hasta 3.3 V y no puede medir los 4.2 V de una batería de litio. Dos resistencias iguales la dividen por la mitad: la batería vale la lectura por 2.",
    without: "Conectada directo, lo que pasa del rango no se lee y el pin se puede dañar.",
    values: [
      [
        "Resistencias",
        <>
          Dos de 100 kΩ, consumen siempre <Tex>{String.raw`4.2\,\mathrm{V} / 200\,\mathrm{k\Omega} = 21\,\mathrm{\mu A}`}</Tex>
        </>,
      ],
      ["Capacitor", "100 nF, entrega la carga de cerca mientras el ADC muestrea"],
      ["Conversión", <Tex>{String.raw`V_{\mathrm{BAT}} = V_{\mathrm{ADC}} \times \frac{R_1 + R_2}{R_2}`}</Tex>],
    ],
  },
  {
    value: "relay",
    label: "Manejo de relé",
    alt: "El pin del micro maneja un transistor S8050 por una resistencia de 1 kΩ; el transistor va entre la bobina del relé y masa, y la bobina lleva un diodo en antiparalelo",
    width: 280,
    height: 226,
    /*
     * rail 5V (160, 40); coil (160, 50…110) text right from 175; diode (100, 50…110) rot 270, cathode on top, text left ending at 83
     * wires (100, 50)–(160, 50), (100, 110)–(160, 110), (160, 110)–(160, 130); junctions (160, 50), (160, 110)
     * transistor at (146, 160): base (116, 160), collector (160, 130), emitter (160, 190) → ground (160, 200)
     * base resistor (56…116, y 160), text above; port GPIO (50, 160)
     */
    draw: (
      <>
        <Rail x={160} y={40} label="5V" />
        <Wire points={[[160, 40], [160, 50]]} />
        <Wire points={[[100, 50], [160, 50]]} />
        <Wire points={[[100, 110], [160, 110]]} />
        <Wire points={[[160, 110], [160, 130]]} />
        <Wire points={[[160, 190], [160, 200]]} />
        <Wire points={[[50, 160], [56, 160]]} />
        <Junction x={160} y={50} />
        <Junction x={160} y={110} />
        <Inductor x={160} y={80} rot={90} label="K1" value="Bobina del relé" />
        <Diode x={100} y={80} rot={270} label="D1" value="1N4148" labelSide="left" />
        <Bjt x={146} y={160} label="Q1" value="S8050" />
        <Resistor x={86} y={160} label="R1" value="1 kΩ" />
        <Port x={50} y={160} label="GPIO" side="left" />
        <Ground x={160} y={200} />
      </>
    ),
    why: "El pin da unos pocos miliamperes y la bobina pide decenas. El pin maneja un transistor por una resistencia, y el transistor conmuta la bobina.",
    without: "Conectado directo al pin no alcanza y lo puede quemar; sin diodo, al cortar, la bobina genera una tensión inversa alta que perfora el transistor.",
    values: [
      ["Transistor", "S8050, o un MOSFET tipo AO3400"],
      ["Resistencia de base", "1 kΩ"],
      ["Diodo de rueda libre", "1N4148 o 1N4007, cátodo a la alimentación"],
    ],
  },
]

/** Pick a common building block: see its schematic, why it is there, what breaks without it, and typical values. */
export function BlockExplorerLab() {
  const [value, setValue] = React.useState(BLOCKS[0].value)
  const block = BLOCKS.find((b) => b.value === value) ?? BLOCKS[0]
  return (
    <Lab title="Catálogo de bloques típicos" hint="Elegí un bloque de la lista y mirá cómo es, por qué existe y qué valores suele tener." onReset={() => setValue(BLOCKS[0].value)}>
      <LabControls columns={1}>
        <ControlField label="Bloque">
          <Select aria-label="Bloque" className="w-full max-w-64" value={value} onValueChange={setValue} options={BLOCKS.map((b) => ({ value: b.value, label: b.label }))} />
        </ControlField>
      </LabControls>
      <LabStage>
        <Schematic width={block.width} height={block.height} label={block.alt}>
          {block.draw}
        </Schematic>
      </LabStage>
      <div aria-live="polite" className="grid gap-x-8 gap-y-3 px-4 py-3 text-small @xl:grid-cols-2">
        <dl className="flex flex-col gap-3">
          <div>
            <dt className="text-caption text-faint-foreground">Por qué existe</dt>
            <dd className="mt-0.5">{block.why}</dd>
          </div>
          <div>
            <dt className="text-caption text-faint-foreground">Qué pasa si falta</dt>
            <dd className="mt-0.5 text-warning">{block.without}</dd>
          </div>
        </dl>
        <div>
          <p className="text-caption text-faint-foreground">Valores típicos</p>
          <dl className="mt-1 divide-y">
            {block.values.map(([k, v]) => (
              <div key={k} className="flex gap-3 py-1.5">
                <dt className="w-20 shrink-0 text-muted-foreground">{k}</dt>
                <dd className="min-w-0">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Lab>
  )
}
