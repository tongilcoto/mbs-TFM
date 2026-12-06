// Lo que recibe el bloque del desglose de goles (GoalBreakdownBlock.vue): las cifras del dibujo y las del texto, ya
// en español. Lo prepara la pantalla (screens/team/breakdown.ts), que es la que lee al servidor (DW-01). Plan R10,
// decisión 2; DW-39.

export type Side = 'izquierda' | 'centro' | 'derecha'

// Verde en los marcados, rojo en los encajados.
export type Tone = 'scored' | 'conceded'

// Las zonas del área que se parten en tres por el lado del remate (D-163).
export type PitchZone = 'areaChica' | 'areaGrande' | 'fueraArea'

// Las cifras del dibujo del área. Izquierda y derecha, vistas desde el equipo que ataca.
export interface PitchCounts {
  // Las nueve casillas: cada zona por el lado del remate, sin penaltis ni faltas directas (plan R10, decisión 18).
  cells: Record<PitchZone, Record<Side, number>>
  // El punto de penalti, aparte.
  penalti: number
  // Los tres iconos de cada lado del ataque.
  plays: Record<Side, { trasFalta: number; faltaDirecta: number; juegoAbierto: number }>
  // Los banderines: los goles tras córner de cada lado.
  corners: { izquierda: number; derecha: number }
  // Debajo de cada lado, su total por lado del ataque.
  sideTotals: Record<Side, number>
}

// Las cifras de la figura del jugador.
export interface BodyCounts {
  cabeza: number
  pieIzquierdo: number
  pieDerecho: number
  otro: number
}

// Una cifra del texto: «Área grande» y «12 (2 pp)».
export interface FigureLine {
  label: string
  value: string
}

export interface FigureGroup {
  title: string
  lines: FigureLine[]
}

export interface BreakdownView {
  // «Goles marcados».
  title: string
  tone: Tone
  // «Completados: 3 de 13 (3 en propia puerta)», con su barra.
  heading: string
  completed: number
  total: number
  pitch: PitchCounts
  // A la derecha del área: zona, jugada, lado del ataque y lado del remate.
  pitchGroups: FigureGroup[]
  // «Con asistencia: 2 de 3», con su barra.
  assisted: { count: number; of: number }
  body: BodyCounts
  // A la derecha de la figura: la parte del cuerpo.
  bodyGroup: FigureGroup
}

// Cuánto se intensifica el color de una cifra, de 0 a 100: más goles, más intenso; sin goles, nada (gris). Se mide
// contra la mayor de su grupo, para que la zona con más goles se vea siempre la más intensa.
export function heat(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0
  return Math.round(35 + (65 * count) / max)
}
