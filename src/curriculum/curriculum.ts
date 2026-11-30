import type { LucideIcon } from "lucide-react"
import { Activity, AudioWaveform, BatteryCharging, Binary, CircuitBoard, Cpu, RadioTower, ScanSearch, Shapes, Thermometer, Triangle, Zap } from "lucide-react"

/*
 * The whole course in one place: stages → chapters → lessons, in learning
 * order. A lesson's text lives in src/content/<chapter id>/<lesson slug>.mdx;
 * everything the site needs to list, link and search it lives here.
 */

export type Level = "Inicial" | "Básico" | "Avanzado"

export interface LessonMeta {
  slug: string
  title: string
  /** One sentence: what you will be able to do after this lesson. */
  summary: string
  level: Level
  /** Honest reading + playing time. */
  minutes: number
  /** Extra search terms: English names, abbreviations, part numbers. */
  keywords?: string[]
}

export interface Chapter {
  id: string
  title: string
  summary: string
  icon: LucideIcon
  lessons: LessonMeta[]
}

export interface Stage {
  id: string
  title: string
  summary: string
  chapters: Chapter[]
}

export const STAGES: Stage[] = [
  {
    id: "foundations",
    title: "Etapa 1 · Fundamentos de circuitos",
    summary: "Si empezás de cero, arrancá acá: qué es la electricidad, cómo se calcula un circuito y cómo se usan los componentes más comunes.",
    chapters: [
      {
        id: "basics",
        title: "Fundamentos de electricidad",
        summary: "Tensión, corriente y resistencia, y las leyes que las vinculan.",
        icon: Zap,
        lessons: [
          { slug: "voltage-current-resistance", title: "Tensión, corriente y resistencia", summary: "Las tres magnitudes básicas de un circuito, explicadas con la imagen del agua.", level: "Inicial", minutes: 10, keywords: ["voltage", "current", "resistance", "volt", "ampere", "ohm"] },
          { slug: "ohms-law", title: "Ley de Ohm", summary: "Si conocés dos magnitudes, calculás la tercera.", level: "Inicial", minutes: 8, keywords: ["ohm's law", "V=IR", "curva tensión-corriente"] },
          { slug: "power-energy", title: "Potencia y energía", summary: "Cuánto calienta un componente y cuánto dura una batería.", level: "Inicial", minutes: 8, keywords: ["power", "energy", "watt", "joule", "mAh", "autonomía"] },
          { slug: "series-parallel", title: "Serie y paralelo", summary: "Las dos formas básicas de conectar componentes y cómo calcular la resistencia equivalente.", level: "Inicial", minutes: 10, keywords: ["series", "parallel", "resistencia equivalente"] },
          { slug: "voltage-divider", title: "Divisor de tensión y leyes de Kirchhoff", summary: "Obtené la tensión que necesitás con dos resistencias y aprendé a plantear las ecuaciones del circuito.", level: "Básico", minutes: 12, keywords: ["voltage divider", "KVL", "KCL", "kirchhoff", "efecto de carga"] },
        ],
      },
      {
        id: "components",
        title: "Componentes básicos",
        summary: "Resistencias, capacitores, inductores e interruptores: cómo reconocerlos y cómo elegirlos.",
        icon: Shapes,
        lessons: [
          { slug: "resistors", title: "Resistencias", summary: "Leer el código de colores, reconocer encapsulados, elegir valor y potencia.", level: "Inicial", minutes: 10, keywords: ["resistor", "bandas de color", "E24", "0603", "SMD", "pull-up"] },
          { slug: "capacitors", title: "Capacitores", summary: "Carga, descarga y constante de tiempo, y por qué hay capacitores de desacople en todos lados.", level: "Básico", minutes: 12, keywords: ["capacitor", "RC", "constante de tiempo", "desacople", "capacitor electrolítico", "MLCC"] },
          { slug: "inductors", title: "Inductores", summary: "La corriente no puede cambiar de golpe: energía almacenada, diodo de rueda libre y fuerza contraelectromotriz.", level: "Básico", minutes: 10, keywords: ["inductor", "RL", "diodo de rueda libre", "ferrita", "transformador"] },
          { slug: "switches-relays", title: "Interruptores, relés y protecciones", summary: "Pulsadores, relés, fusibles y TVS, y contra qué protege cada uno.", level: "Inicial", minutes: 8, keywords: ["switch", "relay", "fuse", "TVS", "pulsador", "antirrebote", "fusible rearmable"] },
        ],
      },
      {
        id: "ac-signals",
        title: "Corriente alterna y señales",
        summary: "Cuando la tensión cambia con el tiempo, el circuito suma una dimensión: la frecuencia.",
        icon: AudioWaveform,
        lessons: [
          { slug: "waveforms", title: "Formas de onda y sus parámetros", summary: "Amplitud, frecuencia, fase, valor eficaz y ciclo de trabajo.", level: "Básico", minutes: 10, keywords: ["waveform", "sine", "RMS", "valor eficaz", "pico a pico", "período", "fase"] },
          { slug: "impedance", title: "Reactancia capacitiva, inductiva e impedancia", summary: "Capacitores e inductores se oponen distinto según la frecuencia.", level: "Básico", minutes: 12, keywords: ["impedance", "reactance", "fasor", "phasor"] },
          { slug: "rc-filters", title: "Filtro RC", summary: "Una resistencia y un capacitor para quedarte con las frecuencias que querés.", level: "Básico", minutes: 12, keywords: ["low pass", "high pass", "frecuencia de corte", "diagrama de Bode", "bode", "pasabajos", "pasaaltos"] },
          { slug: "resonance", title: "Resonancia LC", summary: "Inductor y capacitor se pasan la energía de uno a otro y “cantan” en una frecuencia.", level: "Avanzado", minutes: 10, keywords: ["resonance", "RLC", "factor Q", "factor de calidad", "pasabanda", "frecuencia de resonancia"] },
          { slug: "spectrum", title: "Espectro y decibeles", summary: "Toda forma de onda es una suma de senoidales; el tamaño se mide en dB.", level: "Avanzado", minutes: 12, keywords: ["spectrum", "fourier", "Fourier", "armónicos", "dB", "decibel", "FFT"] },
        ],
      },
    ],
  },
  {
    id: "analog",
    title: "Etapa 2 · Semiconductores y circuitos analógicos",
    summary: "Los circuitos ganan control: conmutar, amplificar, regular.",
    chapters: [
      {
        id: "semiconductors",
        title: "Dispositivos semiconductores",
        summary: "Cómo funcionan el diodo, el transistor bipolar y el MOSFET, y cómo se usan como llave.",
        icon: Triangle,
        lessons: [
          { slug: "diodes", title: "Diodos", summary: "Una válvula de un solo sentido: curva, caída de tensión y usos comunes.", level: "Básico", minutes: 10, keywords: ["diode", "juntura PN", "Schottky", "schottky", "caída directa", "1N4148"] },
          { slug: "leds-zeners", title: "LED y diodo Zener", summary: "Calculá la resistencia de un LED y usá un Zener para obtener una tensión de referencia.", level: "Básico", minutes: 10, keywords: ["LED", "zener", "resistencia limitadora", "Zener", "TL431"] },
          { slug: "bjt", title: "Transistor bipolar (BJT)", summary: "Una corriente chica controla una grande: corte, activa y saturación.", level: "Básico", minutes: 14, keywords: ["BJT", "NPN", "PNP", "transistor", "β", "hFE", "saturación", "S8050"] },
          { slug: "mosfet", title: "MOSFET", summary: "Una llave comandada por tensión: tensión umbral, resistencia de conducción y excitación.", level: "Básico", minutes: 12, keywords: ["MOSFET", "NMOS", "PMOS", "Rds(on)", "Vgs", "compuerta", "llave del lado bajo", "llave del lado alto"] },
        ],
      },
      {
        id: "analog",
        title: "Circuitos analógicos",
        summary: "Amplificadores, comparadores y osciladores con amplificadores operacionales y transistores.",
        icon: Activity,
        lessons: [
          { slug: "opamp-basics", title: "Introducción al amplificador operacional", summary: "Dos reglas de oro para entender la mayoría de los circuitos con operacionales.", level: "Básico", minutes: 12, keywords: ["op-amp", "operacional", "cortocircuito virtual", "corriente de entrada nula", "comparador", "comparator", "LM358"] },
          { slug: "opamp-circuits", title: "Circuitos típicos con operacional", summary: "Inversor, no inversor, seguidor y sumador: la ganancia la fijan dos resistencias.", level: "Avanzado", minutes: 14, keywords: ["inverting", "non-inverting", "follower", "ganancia", "amplificador diferencial", "recorte", "rail-to-rail"] },
          { slug: "transistor-amplifier", title: "Amplificadores con transistor", summary: "Fijá el punto de reposo del transistor para que amplifique sin distorsión.", level: "Avanzado", minutes: 14, keywords: ["common emitter", "emisor común", "polarización", "punto de reposo", "punto Q", "distorsión"] },
          { slug: "oscillators-555", title: "Osciladores y el temporizador 555", summary: "Cómo un circuito genera su propio ritmo: oscilador RC, 555 y cristal.", level: "Avanzado", minutes: 12, keywords: ["555", "oscillator", "astable", "multivibrador", "cristal", "crystal", "disparador Schmitt"] },
        ],
      },
      {
        id: "power",
        title: "Fuentes de alimentación",
        summary: "Todo circuito necesita energía primero: rectificar, regular, baterías.",
        icon: BatteryCharging,
        lessons: [
          { slug: "rectifiers", title: "Rectificación y filtrado", summary: "De alterna a continua: media onda, onda completa, puente y capacitor de filtro.", level: "Básico", minutes: 12, keywords: ["rectifier", "bridge", "puente rectificador", "ripple", "ripple", "capacitor de filtro"] },
          { slug: "linear-regulators", title: "Reguladores lineales", summary: "Cómo regula un LDO, por qué calienta y cuándo no conviene usarlo.", level: "Básico", minutes: 10, keywords: ["LDO", "7805", "AMS1117", "caída mínima (dropout)", "dropout", "disipación"] },
          { slug: "switching-regulators", title: "Fuentes conmutadas: Buck y Boost", summary: "Bajar y subir tensión con eficiencia usando un inductor y una llave rápida.", level: "Avanzado", minutes: 14, keywords: ["buck", "boost", "DC-DC", "ciclo de trabajo", "corriente del inductor", "rectificación sincrónica", "eficiencia"] },
          { slug: "batteries", title: "Baterías y carga", summary: "Capacidad, curva de descarga y cómo se carga una batería de litio.", level: "Básico", minutes: 10, keywords: ["battery", "lithium", "batería de litio", "18650", "CC/CV", "resistencia interna", "placa de protección", "TP4056"] },
        ],
      },
    ],
  },
  {
    id: "systems",
    title: "Etapa 3 · Digital, microcontroladores y sensores",
    summary: "Del 0 y el 1 a un sistema que percibe el mundo.",
    chapters: [
      {
        id: "digital",
        title: "Electrónica digital",
        summary: "Compuertas, flip-flops y la interfaz entre el mundo analógico y el digital.",
        icon: Binary,
        lessons: [
          { slug: "logic-gates", title: "Niveles lógicos y compuertas", summary: "Cómo los niveles alto y bajo representan 1 y 0, y qué hace cada una de las siete compuertas.", level: "Inicial", minutes: 10, keywords: ["logic gate", "AND", "OR", "NOT", "NAND", "XOR", "tabla de verdad", "TTL", "CMOS", "74HC"] },
          { slug: "combinational", title: "Binario y lógica combinacional", summary: "Sumar, decodificar y seleccionar con compuertas.", level: "Básico", minutes: 12, keywords: ["binary", "adder", "sumador", "decoder", "decodificador", "mux", "hexadecimal", "display de 7 segmentos"] },
          { slug: "sequential", title: "Flip-flops y lógica secuencial", summary: "El circuito gana memoria: flip-flops, contadores y registros de desplazamiento.", level: "Básico", minutes: 12, keywords: ["flip-flop", "flip-flop D", "counter", "shift register", "reloj", "74HC595", "registro"] },
          { slug: "adc-dac", title: "ADC y DAC", summary: "Muestreo, cuantización, resolución y qué es el aliasing.", level: "Básico", minutes: 12, keywords: ["ADC", "DAC", "frecuencia de muestreo", "resolución", "cuantización", "aliasing", "Nyquist", "tensión de referencia"] },
          { slug: "pwm", title: "PWM: modulación por ancho de pulso", summary: "Solo prender y apagar, y aun así lograr brillo y velocidad intermedios.", level: "Inicial", minutes: 8, keywords: ["PWM", "duty cycle", "ciclo de trabajo", "dimmer", "servo", "control de velocidad de motor"] },
        ],
      },
      {
        id: "mcu",
        title: "Microcontroladores e interfaces de comunicación",
        summary: "Cómo se usan los pines de un microcontrolador y cómo se hablan los chips entre sí.",
        icon: Cpu,
        lessons: [
          { slug: "gpio", title: "Microcontroladores y GPIO", summary: "Push-pull, drenador abierto, pull-up y pull-down, y cómo conectar pulsadores y LED.", level: "Inicial", minutes: 12, keywords: ["GPIO", "MCU", "pull-up", "pull-down", "pull-up", "drenador abierto", "open drain", "push-pull", "antirrebote", "Arduino", "STM32", "ESP32"] },
          { slug: "uart", title: "UART (puerto serie)", summary: "Dos cables y una velocidad acordada: cómo es una trama.", level: "Básico", minutes: 10, keywords: ["UART", "serial", "baudios", "baud", "TX", "RX", "bit de inicio", "RS-232", "USB a serie"] },
          { slug: "i2c", title: "Bus I²C", summary: "Muchos chips en dos cables: direcciones, ACK y resistencias de pull-up.", level: "Básico", minutes: 12, keywords: ["I2C", "IIC", "SDA", "SCL", "ACK", "dirección de esclavo", "resistencia de pull-up"] },
          { slug: "spi", title: "Bus SPI", summary: "Comunicación sincrónica rápida con cuatro cables: polaridad y fase del reloj.", level: "Básico", minutes: 10, keywords: ["SPI", "MOSI", "MISO", "SCK", "CS", "CPOL", "CPHA", "chip select"] },
          { slug: "buses-overview", title: "CAN, RS-485 y USB de un vistazo", summary: "Buses que llegan más lejos y resisten mejor el ruido, y cómo elegir la interfaz.", level: "Avanzado", minutes: 10, keywords: ["CAN", "RS-485", "USB", "señal diferencial", "resistencia de terminación", "1-Wire", "I2S"] },
        ],
      },
      {
        id: "sensors",
        title: "Sensores",
        summary: "Convertir temperatura, luz, movimiento y fuerza en señales eléctricas y leerlas con el microcontrolador.",
        icon: Thermometer,
        lessons: [
          { slug: "sensor-basics", title: "Sensores y acondicionamiento de señal", summary: "Sensibilidad, rango, exactitud y resolución, y cómo llevar la señal al ADC.", level: "Básico", minutes: 10, keywords: ["sensor", "sensibilidad", "exactitud", "resolución", "acondicionamiento de señal", "calibración", "filtro"] },
          { slug: "temperature", title: "Sensores de temperatura", summary: "Termistores, sensores digitales y termocuplas: cuándo conviene cada uno.", level: "Básico", minutes: 10, keywords: ["NTC", "thermistor", "termistor", "DS18B20", "termocupla", "PT100", "valor B"] },
          { slug: "light-distance", title: "Sensores de luz y distancia", summary: "Fotorresistencias, fotodiodos, infrarrojo y ultrasonido para medir distancia.", level: "Básico", minutes: 12, keywords: ["LDR", "photodiode", "fotosensible", "infrarrojo", "ultrasonido", "HC-SR04", "ToF", "tiempo de vuelo"] },
          { slug: "motion", title: "Sensores de movimiento y posición", summary: "Acelerómetros, giróscopos, sensores Hall y encoders.", level: "Avanzado", minutes: 12, keywords: ["IMU", "accelerometer", "gyroscope", "MPU6050", "Hall", "hall", "encoder", "encoder", "magnetómetro"] },
          { slug: "force-environment", title: "Sensores de fuerza, presión y ambiente", summary: "Cómo pesar con galgas y puente, y cómo medir humedad, presión y gases.", level: "Avanzado", minutes: 12, keywords: ["strain gauge", "galga extensiométrica", "puente de Wheatstone", "HX711", "pesaje", "humedad", "presión atmosférica", "BME280", "gases"] },
        ],
      },
    ],
  },
  {
    id: "practice",
    title: "Etapa 4 · Inalámbrico y diseño práctico",
    summary: "Introducción a RF, y después todo lo aprendido convertido en un esquemático y una placa.",
    chapters: [
      {
        id: "rf",
        title: "RF e inalámbrico",
        summary: "Cuando la señal sale del cable: ondas electromagnéticas, modulación, antenas y adaptación.",
        icon: RadioTower,
        lessons: [
          { slug: "em-waves", title: "Ondas electromagnéticas y espectro radioeléctrico", summary: "Frecuencia, longitud de onda y quién ocupa cada banda.", level: "Básico", minutes: 10, keywords: ["RF", "wavelength", "longitud de onda", "bandas", "2.4G", "Sub-GHz", "ISM"] },
          { slug: "modulation", title: "Modulación: montar la información sobre una portadora", summary: "AM, FM, PM, modulación digital y diagrama de constelación.", level: "Avanzado", minutes: 14, keywords: ["modulation", "AM", "FM", "ASK", "FSK", "PSK", "QAM", "constelación", "ancho de banda"] },
          { slug: "antennas", title: "antena", summary: "Cómo una antena convierte corriente en onda: largo, diagrama de radiación y ganancia.", level: "Avanzado", minutes: 12, keywords: ["antenna", "dipole", "dipolo", "ganancia", "dBi", "diagrama de radiación", "polarización", "antena en PCB"] },
          { slug: "transmission-lines", title: "Líneas de transmisión y adaptación de impedancias", summary: "Por qué 50 Ω y cómo se refleja la señal cuando no hay adaptación.", level: "Avanzado", minutes: 14, keywords: ["transmission line", "50 ohm", "reflexión", "ROE", "VSWR", "pérdida de retorno", "carta de Smith", "impedancia característica", "microstrip"] },
          { slug: "link-budget", title: "Presupuesto de enlace y tecnologías inalámbricas", summary: "Cuánto alcanza una señal, y dónde encajan Wi-Fi, Bluetooth, LoRa y NFC.", level: "Avanzado", minutes: 12, keywords: ["link budget", "dBm", "sensibilidad del receptor", "pérdida de trayecto", "Wi-Fi", "BLE", "Bluetooth", "LoRa", "NFC", "Zigbee"] },
        ],
      },
      {
        id: "schematics",
        title: "Leer esquemáticos",
        summary: "Desarmar un esquemático desconocido en bloques que ya conocés.",
        icon: ScanSearch,
        lessons: [
          { slug: "symbols", title: "símbolos esquemáticos", summary: "Los símbolos más comunes, y la diferencia entre la norma china (GB) y la estadounidense.", level: "Inicial", minutes: 10, keywords: ["symbol", "símbolos", "designador", "norma GB", "IEC", "ANSI"] },
          { slug: "reading-schematics", title: "Cómo leer un esquemático", summary: "Etiquetas de red, símbolos de alimentación, buses: leer siguiendo la señal.", level: "Básico", minutes: 12, keywords: ["schematic", "net label", "etiqueta de red", "símbolo de alimentación", "diagrama en bloques", "flujo de señal"] },
          { slug: "common-blocks", title: "Circuitos típicos", summary: "Desacople, reset, cristal, adaptación de niveles, protección contra inversión: reconocerlos a simple vista.", level: "Básico", minutes: 14, keywords: ["decoupling", "desacople", "circuito de reset", "adaptador de niveles", "protección contra inversión de polaridad", "ESD", "LED indicador", "circuito de autoprogramación"] },
          { slug: "datasheets", title: "Leer hojas de datos", summary: "Valores máximos, valores típicos y curvas: por dónde empezar.", level: "Básico", minutes: 10, keywords: ["datasheet", "hoja de datos", "valores máximos absolutos", "valor típico", "especificaciones", "pinout"] },
        ],
      },
      {
        id: "design",
        title: "Diseño de circuitos y PCB",
        summary: "De una idea a una placa que funciona, y cómo depurarla.",
        icon: CircuitBoard,
        lessons: [
          { slug: "design-flow", title: "De los requisitos al circuito: el proceso de diseño", summary: "Requisitos, diagrama en bloques, selección, esquemático, PCB, prototipo y depuración.", level: "Básico", minutes: 10, keywords: ["design flow", "selección de componentes", "BOM", "diagrama en bloques", "prototipo", "EDA", "KiCad", "EasyEDA"] },
          { slug: "pcb-basics", title: "Fundamentos de PCB", summary: "Capas, pistas, vías y huellas; qué ancho debe tener una pista.", level: "Básico", minutes: 12, keywords: ["PCB", "pistas", "vía", "via", "espesor de cobre", "ancho de pista", "huella", "serigrafía", "máscara antisoldante", "placa de cuatro capas"] },
          { slug: "layout-emc", title: "Disposición, masa y EMC", summary: "La corriente siempre vuelve: camino de retorno, lazos de desacople e interferencias.", level: "Avanzado", minutes: 14, keywords: ["layout", "grounding", "masa", "camino de retorno", "EMC", "EMI", "plano de masa", "diafonía"] },
          { slug: "measurement", title: "Instrumentos y depuración", summary: "Multímetro, osciloscopio y analizador lógico, y qué revisar primero cuando la placa no anda.", level: "Básico", minutes: 12, keywords: ["multimeter", "oscilloscope", "multímetro", "osciloscopio", "analizador lógico", "disparo", "punta de prueba", "depuración"] },
        ],
      },
    ],
  },
]

export interface LessonRef {
  stage: Stage
  chapter: Chapter
  lesson: LessonMeta
  /** "basics/ohms-law": the lesson's id everywhere (URL, progress, content path). */
  key: string
  /** Position in the whole course, from 0. */
  index: number
}

export const CHAPTERS: Chapter[] = STAGES.flatMap((s) => s.chapters)

export const LESSONS: LessonRef[] = STAGES.flatMap((stage) =>
  stage.chapters.flatMap((chapter) => chapter.lessons.map((lesson) => ({ stage, chapter, lesson, key: `${chapter.id}/${lesson.slug}`, index: 0 }))),
).map((ref, index) => ({ ...ref, index }))

const byKey = new Map(LESSONS.map((l) => [l.key, l]))

export function findLesson(chapterId: string | undefined, slug: string | undefined): LessonRef | undefined {
  return byKey.get(`${chapterId}/${slug}`)
}

export function findChapter(chapterId: string | undefined): { stage: Stage; chapter: Chapter } | undefined {
  for (const stage of STAGES) {
    const chapter = stage.chapters.find((c) => c.id === chapterId)
    if (chapter) return { stage, chapter }
  }
  return undefined
}

export const lessonPath = (key: string) => `/learn/${key}`
export const chapterPath = (chapterId: string) => `/learn/${chapterId}`
